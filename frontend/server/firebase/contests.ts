import "server-only";
import {z} from "zod";
import {active,batchById,data,eq,fail,firebase,must,newId,notice,numeric,parse,query,ref,sort,stamp,str,type Row} from "./core";
import {canonical} from "./content";
import {soundLink} from "./edits";

// One weekly edit contest at a time. Entries are ordinary videos (same review and points); the team picks up to three winners.
const DAYS=7;
const open=(c:Row)=>!c.announced&&c.ends>stamp();
const recent=()=>data(query("contests").orderBy("starts","desc").limit(5));

async function visibleWinners(list:Row[]){
 const owners=await batchById("profiles",list.flatMap(c=>(c.winners||[]).map((w:Row)=>w.user)));
 return list.map(c=>({id:c.id,title:c.title,spotify_url:c.spotify_url,announced:c.announced,winners:(c.winners||[]).filter((w:Row)=>owners.get(w.user)?.active)})).filter(c=>c.winners.length);
}
export async function current(){
 const c=(await recent()).find(c=>!c.announced);
 if(!c)return null;
 const {id,title,spotify_url,sound,ends}=c;
 return {id,title,spotify_url,sound,ends,open:open(c)}
}
export async function winners(p:URLSearchParams){
 if(p.get("latest")==="1"){
  const since=new Date(Date.now()-DAYS*86400000).toISOString();
  return {contests:await visibleWinners((await data(query("contests").orderBy("announced","desc").limit(1))).filter(c=>c.announced>since))};
 }
 const editor=p.get("editor")?numeric(p.get("editor")):0;
 let list=await data(query("contests").orderBy("announced","desc").limit(30));
 if(!editor)return {contests:await visibleWinners(list)};
 const profile=await must("profiles",editor);if(!profile.active)fail(404,"Not found.");
 list=list.map(c=>({...c,winners:(c.winners||[]).filter((w:Row)=>w.user===editor)}));
 const videos=(await data(sort(eq("edit_posts","user",editor)).limit(50))).filter(v=>v.status==="approved").map(({id,track_title,url,platform})=>({id,track_title,url,platform}));
 return {contests:await visibleWinners(list),editor:{id:editor,username:profile.username,videos}}
}
export async function create(body:Row,u:Row){
 if(!u.admin)fail(403,"Administrator access required.");
 const title=parse(str(80,3),body.title),spotify_url=canonical(body.spotify_url,"track"),sound=soundLink(body.sound);
 if((await recent()).some(open))fail(400,"A contest is already running.");
 const id=newId(),now=Date.now();
 await ref("contests",id).set({id,title,spotify_url,sound,owner:u.id,starts:new Date(now).toISOString(),ends:new Date(now+DAYS*86400000).toISOString()});
 return {id}
}
export async function entries(u:Row){
 if(!u.admin)fail(403,"Administrator access required.");
 const c=await current();if(!c)return [];
 return (await data(eq("edit_posts","contest",c.id).where("status","==","approved").limit(200))).map(({id,user_name,url,platform})=>({id,user_name,url,platform}))
}
export async function announce(body:Row,u:Row){
 if(!u.admin)fail(403,"Administrator access required.");
 const contest=numeric(body.contest),posts=parse(z.array(z.number().int().positive()).min(1).max(3),body.posts);
 await firebase().db.runTransaction(async tx=>{
  await active(tx,u);const c=await must("contests",contest,tx);if(c.announced)fail(400,"Winners were already announced.");
  const list:Row[]=[];
  for(const id of posts){
   const p=await must("edit_posts",id,tx);
   if(p.contest!==contest||p.status!=="approved"||list.some(w=>w.user===p.user))fail(400,"Pick approved entries from different members.");
   list.push({rank:list.length+1,user:p.user,user_name:p.user_name,url:p.url,platform:p.platform});
  }
  tx.update(ref("contests",contest),{announced:stamp(),winners:list,winner_ids:list.map(w=>w.user)});
  for(const w of list)await notice(tx,w.user,"You placed #"+w.rank+" in the edit contest: "+c.title+". Get your share card on the Winners page.");
 });
 return {status:"announced"}
}
export async function forgetWinner(user:number){
 for(const c of await data(query("contests").where("winner_ids","array-contains",user)))
  await ref("contests",c.id).update({winners:c.winners.filter((w:Row)=>w.user!==user),winner_ids:c.winner_ids.filter((id:number)=>id!==user)});
}
