import "server-only";
import {z} from "zod";
import {active,activeOwners,batchById,data,eq,fail,firebase,get,lock,lockFree,must,newId,notice,numeric,parse,query,ref,sort,stamp,str,unlock,verified,type Row} from "./core";

// Sharing programme: members make short videos with a featured track, a moderator checks the link, the member earns points.
// Points only buy visibility on the /edits page. They never buy a playlist place, streams, follows or money.
export const POINTS={post:10,feature:30,referral:20};
const FEATURE_DAYS=7,SLOTS={track:10,editor:3},MAX_PENDING=5;

const link=(raw:unknown,hosts:string[],message:string)=>{
 let u:URL;try{u=new URL(parse(str(500,1),raw))}catch{fail(400,message)}
 if(u.protocol!=="https:"||u.username||u.password||u.port||!hosts.includes(u.hostname.replace(/^www\./,"")))fail(400,message);
 return u
};
export const soundLink=(raw:unknown)=>link(raw,["tiktok.com","instagram.com","youtube.com","youtu.be","soundcloud.com","drive.google.com","dropbox.com"],"Add a TikTok, Instagram, YouTube, SoundCloud, Google Drive or Dropbox link where editors can get the audio.").href;
export function videoLink(raw:unknown){
 const message="Paste the full link of a TikTok video, Instagram reel or YouTube Short.";
 const u=link(raw,["tiktok.com","instagram.com","youtube.com"],message),host=u.hostname.replace(/^www\./,"");
 let m:RegExpMatchArray|null;
 if(host==="tiktok.com"&&(m=u.pathname.match(/^\/(@[\w.-]+)\/video\/(\d{6,25})\/?$/)))return {platform:"TikTok",key:"edit:tiktok:"+m[2],url:"https://www.tiktok.com/"+m[1]+"/video/"+m[2]};
 if(host==="instagram.com"&&(m=u.pathname.match(/^\/(?:[\w.]+\/)?(?:reel|reels|p)\/([\w-]{5,40})\/?$/)))return {platform:"Instagram",key:"edit:instagram:"+m[1],url:"https://www.instagram.com/reel/"+m[1]};
 if(host==="youtube.com"&&(m=u.pathname.match(/^\/shorts\/([\w-]{6,20})\/?$/)))return {platform:"YouTube",key:"edit:youtube:"+m[1],url:"https://www.youtube.com/shorts/"+m[1]};
 fail(400,message)
}

const liveFeatures=async()=>(await data(query("edit_features").where("until",">",stamp()))).sort((a,b)=>String(a.starts).localeCompare(String(b.starts)));
const scoreOf=(s:Row|null,u:Row):Row=>s||{user:u.id,user_name:u.username,balance:0,total:0,posts:0};

export async function board(){
 const [features,top]=await Promise.all([liveFeatures(),data(query("edit_scores").orderBy("total","desc").limit(20))]);
 const owners=await batchById("profiles",[...features,...top].map(r=>r.user));
 const tracks=await batchById("tracks",features.filter(f=>f.kind==="track").map(f=>f.track));
 const on=(r:Row)=>owners.get(r.user)?.active;
 return {
  points:POINTS,days:FEATURE_DAYS,
  tracks:features.filter(f=>f.kind==="track"&&on(f)&&tracks.get(f.track)&&!tracks.get(f.track)!.hidden).map(({id,user,user_name,title,genre,spotify_url,sound,cost,until})=>({id,user,user_name,title,genre,spotify_url,sound,team:!cost,until})),
  editors:features.filter(f=>f.kind==="editor"&&on(f)).map(({id,user,user_name,link})=>({id,user,user_name,link})),
  top:top.filter(r=>on(r)&&r.total>0).slice(0,10).map(({user,user_name,total,posts})=>({user,user_name,total,posts})),
 }
}
export async function mine(u:Row){
 const [score,posts]=await Promise.all([get("edit_scores",u.id),data(sort(eq("edit_posts","user",u.id)).limit(20))]);
 const {balance,total}=scoreOf(score,u);
 return {balance,total,posts:posts.map(({id,track_title,url,platform,status,note,created})=>({id,track_title,url,platform,status,note,created}))}
}
export async function submit(body:Row,u:Row){
 verified(u);
 if(body.disclosed!==true)fail(400,"Confirm that your video says it is part of a sharing campaign.");
 const contest=body.contest?numeric(body.contest):0,feature=contest?0:numeric(body.feature),video=videoLink(body.url),invited=body.ref?numeric(body.ref):0;
 await firebase().db.runTransaction(async tx=>{
  await active(tx,u);
  const f=contest?await must("contests",contest,tx):await must("edit_features",feature,tx);
  if(contest){if(f.announced||f.ends<=stamp())fail(400,"This contest has closed.");f.user=f.owner}
  else if(f.kind!=="track"||f.until<=stamp())fail(400,"This track is no longer featured.");
  if(f.user===u.id)fail(400,"You cannot earn points with your own track.");
  const pending=await tx.get(eq("edit_posts","user",u.id).where("status","==","pending").limit(MAX_PENDING));
  if(pending.docs.length>=MAX_PENDING)fail(400,"Wait until your pending videos are reviewed.");
  await lockFree(tx,video.key);
  const id=newId();lock(tx,video.key,id);
  tx.create(ref("edit_posts",id),{id,user:u.id,user_name:u.username,track:f.track||0,contest,track_title:f.title,url:video.url,platform:video.platform,key:video.key,invited_by:invited===u.id?0:invited,status:"pending",note:"",created:stamp()});
 });
 return {status:"pending"}
}
export async function review(id:number,decision:string,note:string,u:Row){
 if(!u.admin)fail(403,"Administrator access required.");
 if(!["approve","reject"].includes(decision))fail(400,"Invalid or closed decision.");
 return firebase().db.runTransaction(async tx=>{
  await active(tx,u);const row=await must("edit_posts",id,tx);
  if(row.status!=="pending")fail(400,"Invalid or closed decision.");
  const score=decision==="approve"?await get("edit_scores",row.user,tx):null;
  // The inviter is paid for a real newcomer only: their first approved video, on an account younger than the inviter's.
  let inviter:Row|null=null,inviterScore:Row|null=null;
  if(decision==="approve"&&!score?.posts&&row.invited_by){
   const [host,guest]=[await get("profiles",row.invited_by,tx),await get("profiles",row.user,tx)];
   if(host?.active&&guest&&String(guest.created)>String(host.created)){inviter=host;inviterScore=await get("edit_scores",host.id,tx)}
  }
  tx.update(ref("edit_posts",id),{status:decision==="approve"?"approved":"rejected",note,reviewer:u.id,reviewed:stamp()});
  if(decision==="approve"){
   const s=scoreOf(score,{id:row.user,username:row.user_name});
   tx.set(ref("edit_scores",row.user),{...s,balance:s.balance+POINTS.post,total:s.total+POINTS.post,posts:s.posts+1});
   if(inviter){
    const h=scoreOf(inviterScore,{id:inviter.id,username:inviter.username});
    tx.set(ref("edit_scores",inviter.id),{...h,balance:h.balance+POINTS.referral,total:h.total+POINTS.referral});
    await notice(tx,inviter.id,row.user_name+" joined with your invite link. You earned "+POINTS.referral+" points.");
   }
  }else unlock(tx,row.key);
  await notice(tx,row.user,decision==="approve"?"Your video for "+row.track_title+" earned "+POINTS.post+" points.":"Your video for "+row.track_title+" was not accepted."+(note?" "+note:""));
  const audit=newId();tx.create(ref("moderation_audit",audit),{id:audit,administrator:u.id,kind:"edits",target:id,decision,note,created:stamp()});
  return {status:"resolved"}
 })
}
export async function feature(body:Row,u:Row){
 verified(u);
 const kind=parse(z.enum(["track","editor"]),body.kind);
 const extra:Row={};
 if(kind==="track"){
  if(body.rights!==true)fail(400,"Confirm that you control this music and allow members to use it in short videos.");
  extra.track=numeric(body.track);
  extra.sound=soundLink(body.sound);
 }else extra.link=link(body.link,["tiktok.com","instagram.com","youtube.com"],"Add the link to your TikTok, Instagram or YouTube profile.").href;
 // The site team can add picks without points; they are labelled as such.
 const cost=u.admin&&kind==="track"?0:POINTS.feature;
 await firebase().db.runTransaction(async tx=>{
  await active(tx,u);
  const live=(await tx.get(query("edit_features").where("until",">",stamp()))).docs.map(d=>d.data()!).filter(f=>f.kind===kind);
  if(cost){
   if(live.some(f=>f.user===u.id&&f.cost))fail(400,"You already have an active spot.");
   if(live.length>=SLOTS[kind])fail(400,"All spots are taken. Try again when one ends.");
  }
  if(kind==="track"){
   const t=await must("tracks",extra.track,tx);if(t.owner!==u.id||t.hidden)fail(404,"Not found.");
   if(live.some(f=>f.track===t.id))fail(400,"This track is already featured.");
   Object.assign(extra,{title:t.title,genre:t.genre,spotify_url:t.spotify_url});
  }
  const score=scoreOf(await get("edit_scores",u.id,tx),u);
  if(score.balance<cost)fail(400,"You need "+cost+" points.");
  if(cost)tx.set(ref("edit_scores",u.id),{...score,balance:score.balance-cost});
  const id=newId(),now=Date.now();
  tx.create(ref("edit_features",id),{id,kind,user:u.id,user_name:u.username,cost,starts:new Date(now).toISOString(),until:new Date(now+FEATURE_DAYS*86400000).toISOString(),...extra});
 });
 return {status:"featured"}
}
export async function unfeature(body:Row,u:Row){
 if(!u.admin)fail(403,"Administrator access required.");
 const id=numeric(body.id);await must("edit_features",id);await ref("edit_features",id).update({until:stamp()});
 return {status:"removed"}
}
