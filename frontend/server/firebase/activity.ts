import "server-only";
import {z} from "zod";
import {active,data,eq,fail,firebase,get,keyRef,lock,must,newId,notice,numeric,page,parse,query,rate,ref,size,stamp,str,unlock,verified,type Row} from "./core";
export const PITCHES_PER_DAY=20;
export const statuses=["pending","accepted","declined","withdrawn"] as const;
export async function submissions(p:URLSearchParams,u:Row){
 let q=p.get("role")==="artist"?eq("submissions","artist",u.id):p.get("role")==="curator"?eq("submissions","curator",u.id):query("submissions").where("parties","array-contains",u.id);
 const status=p.get("status");if(status&&statuses.includes(status as typeof statuses[number]))q=q.where("status","==",status);
 return page(q,p,submissionView)
}
export function submissionView(r:Row){const {id,track,playlist,artist,curator,track_title,playlist_title,spotify_url,pitch,status,feedback,created,reviewed}=r;return {id,track,playlist,artist,curator,track_title,playlist_title,spotify_url,pitch,status,feedback,created,reviewed}}
export async function send(body:Row,u:Row){
 verified(u);const track=numeric(body.track),playlist=numeric(body.playlist),pitch=parse(str(1000),body.pitch??"");const id=newId();
 // A daily ceiling keeps one account from flooding every curator.
 await rate("pitch-day:"+u.id,PITCHES_PER_DAY,86400);
 return firebase().db.runTransaction(async tx=>{const actor=await active(tx,u);if(!actor.artist)fail(403,"Enable your artist role first.");const t=await must("tracks",track,tx),p=await must("playlists",playlist,tx);const owner=await must("profiles",p.owner,tx);
 if(t.owner!==u.id||p.owner===u.id)fail(403,"Not allowed.");
 if(t.hidden||p.hidden||!p.accepting||!owner.active||!owner.curator)fail(400,"Playlist is unavailable.");
 // Anyone can list any Spotify URL, so pitches wait until a moderator has confirmed the owner.
 if(!p.verified)fail(400,"This playlist cannot receive submissions until its ownership is verified.");
 const k="submission:"+track+":"+playlist;if((await tx.get(keyRef(k))).exists)fail(400,"You have already sent this track to this playlist.");
 const row={id,track,playlist,artist:u.id,curator:p.owner,parties:[u.id,p.owner],track_title:t.title,playlist_title:p.title,spotify_url:t.spotify_url,pitch,status:"pending",feedback:"",reviewed:null,created:stamp()};
 lock(tx,k,id);tx.create(ref("submissions",id),row);await notice(tx,p.owner,"New submission: "+t.title);return submissionView(row)})
}
export async function review(id:number,body:Row,u:Row){
 const decision=parse(z.enum(["accepted","declined","withdrawn"]),body.status),feedback=parse(str(1500),body.feedback??"");
 return firebase().db.runTransaction(async tx=>{await active(tx,u);const s=await must("submissions",id,tx);
 if(!s.parties.includes(u.id))fail(404,"Not found.");
 if(s.status!=="pending")fail(400,"Submission already closed.");
 if(decision==="withdrawn"?s.artist!==u.id:s.curator!==u.id)fail(403,"Not allowed.");
 const other=decision==="withdrawn"?s.curator:s.artist;const p=await get("profiles",other,tx);
 const next={...s,status:decision,feedback,reviewed:stamp()};tx.update(ref("submissions",id),{status:decision,feedback,reviewed:next.reviewed});
 // A withdrawn pitch never got an answer, so the artist may send it again.
 if(decision==="withdrawn")unlock(tx,"submission:"+s.track+":"+s.playlist);if(p?.active)await notice(tx,other,"Submission "+decision+": "+s.track_title);return submissionView(next)})
}
export async function messages(p:URLSearchParams,u:Row){return page(query("messages").where("parties","array-contains",u.id),p,messageView)}
export function messageView(r:Row){const {id,sender,recipient,body,created,sender_name,recipient_name}=r;return {id,sender,recipient,body,created,sender_name,recipient_name}}
export async function message(body:Row,u:Row){
 verified(u);const recipient=numeric(body.recipient),text=parse(str(2000,1),body.body);if(recipient===u.id)fail(400,"Invalid recipient.");
 return firebase().db.runTransaction(async tx=>{await active(tx,u);const r=await must("profiles",recipient,tx);if(!r.active)fail(400,"Invalid recipient.");
 const a=await tx.get(eq("submissions","artist",u.id).where("curator","==",recipient).limit(1));
 const b=a.empty?await tx.get(eq("submissions","artist",recipient).where("curator","==",u.id).limit(1)):null;
 if(a.empty&&b?.empty)fail(403,"Messaging is available after a submission.");
 const id=newId(),row={id,sender:u.id,recipient,parties:[u.id,recipient],sender_name:u.username,recipient_name:r.username,body:text,created:stamp()};
 tx.create(ref("messages",id),row);await notice(tx,recipient,"New message from "+u.username);return messageView(row)})
}
export async function contacts(u:Row){
 const rows=await data(query("submissions").where("parties","array-contains",u.id).limit(500));
 const ids=[...new Set(rows.map(s=>s.artist===u.id?s.curator:s.artist))];
 const {batchById}=await import("./core");const m=await batchById("profiles",ids);return ids.filter(id=>m.get(id)?.active).map(id=>({id,username:m.get(id)!.username}));
}
export async function notifications(u:Row,mark:boolean){
 const q=eq("notifications","user",u.id);
 if(mark){const {db}=firebase();const w=db.bulkWriter();try{for(const doc of (await q.where("read","==",false).limit(500).get()).docs)w.update(doc.ref,{read:true}).catch(console.error)}finally{await w.close()}}
 return (await data(q.orderBy("created","desc").limit(100))).map(({id,body,read,created})=>({id,body,read,created}))
}
export async function stats(u:Row){
 const roleCounts=await Promise.all(["artist","curator"].flatMap(role=>statuses.map(s=>size(eq("submissions",role,u.id).where("status","==",s)))));
 const [tracks,playlists,followers]=await Promise.all([size(eq("tracks","owner",u.id)),size(eq("playlists","owner",u.id)),size(eq("follows","target",u.id))]);
 const result:Row={tracks,playlists,followers,sent:0,received:0,accepted:roleCounts[1]};
 statuses.forEach((s,i)=>{result["sent_"+s]=roleCounts[i];result["received_"+s]=roleCounts[i+4];result.sent+=roleCounts[i];result.received+=roleCounts[i+4]});return result
}
