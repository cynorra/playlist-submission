import "server-only";
import {z} from "zod";
import {active,data,eq,fail,firebase,get,lock,lockFree,must,newId,notice,numeric,owned,page,parse,query,ref,stamp,str,unlock,verified,type Row} from "./core";
import {review} from "./edits";
export async function verify(id:number,body:Row,u:Row){
 verified(u);const evidence=parse(str(1500,10),body.evidence);
 return firebase().db.runTransaction(async tx=>{await active(tx,u);const p=owned(await must("playlists",id,tx),u);if(p.verified||p.hidden)fail(400,"Playlist is already verified or restricted.");
 const key="verification:"+id;await lockFree(tx,key);const n=newId();lock(tx,key,n);tx.create(ref("verifications",n),{id:n,playlist:id,owner:u.id,owner_name:u.username,title:p.title,evidence,status:"pending",created:stamp()});return {status:"pending"}})
}
export async function report(body:Row,u:Row){
 const kind=parse(z.enum(["playlist","track","smart_link"]),body.kind),target=numeric(body.id),reason=parse(str(1000,5),body.reason),name=kind==="playlist"?"playlists":kind==="track"?"tracks":"smart_links";
 await firebase().db.runTransaction(async tx=>{await active(tx,u);const r=await must(name,target,tx),owner=await must("profiles",r.owner,tx);if(!r.public||!owner.active)fail(404,"Not found.");
 const k="report:"+u.id+":"+kind+":"+target;await lockFree(tx,k);const id=newId();lock(tx,k,id);tx.create(ref("reports",id),{id,reporter:u.id,kind,target,owner:r.owner,reason,resolved:false,created:stamp()})});return {status:"reported"}
}
export async function adminList(p:URLSearchParams,u:Row){
 if(!u.admin)fail(403,"Administrator access required.");
 const kind=p.get("kind");
 if(kind==="reports")return page(eq("reports","resolved",false),p);
 if(kind==="verifications")return page(eq("verifications","status","pending"),p);
 if(kind==="edits")return page(eq("edit_posts","status","pending"),p);
 fail(400,"Invalid moderation queue.")
}
export async function resolve(body:Row,u:Row){
 if(!u.admin)fail(403,"Administrator access required.");
 const kind=parse(z.enum(["reports","verifications","edits"]),body.kind),id=numeric(body.id),decision=parse(z.enum(["dismiss","hide","approve","reject"]),body.decision),note=parse(str(1000),body.note??"");
 if(kind==="edits")return review(id,decision,note,u);
 return firebase().db.runTransaction(async tx=>{await active(tx,u);const row=await must(kind,id,tx);
 if(kind==="verifications"){
  if(!["approve","reject"].includes(decision)||row.status!=="pending")fail(400,"Invalid or closed decision.");
  const p=await must("playlists",row.playlist,tx);if(decision==="approve"&&p.hidden)fail(400,"Restricted listing.");
  tx.update(ref(kind,id),{status:decision==="approve"?"approved":"rejected",reviewed:stamp(),reviewer:u.id,note});
  if(decision==="approve")tx.update(ref("playlists",row.playlist),{verified:true});
  unlock(tx,"verification:"+row.playlist);await notice(tx,row.owner,"Playlist verification "+(decision==="approve"?"approved":"rejected")+": "+row.title);
 }else{
  if(!["dismiss","hide"].includes(decision)||row.resolved)fail(400,"Invalid or closed decision.");
  const name=row.kind==="playlist"?"playlists":row.kind==="track"?"tracks":"smart_links",r=await get(name,row.target,tx);
  tx.update(ref(kind,id),{resolved:true,decision,reviewer:u.id,note,reviewed:stamp()});
  if(r&&decision==="hide"){tx.update(ref(name,row.target),{hidden:true,public:false});await notice(tx,r.owner,"A listing was restricted by moderation. Contact support for details.")}
  unlock(tx,"report:"+row.reporter+":"+row.kind+":"+row.target)
 }
 const auditId=newId();tx.create(ref("moderation_audit",auditId),{id:auditId,administrator:u.id,kind,target:id,decision,note,created:stamp()});return {status:"resolved"}
 })
}
