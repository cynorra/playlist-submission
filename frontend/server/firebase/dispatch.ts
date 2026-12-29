import "server-only";
import {fail,requireUser,numeric,type Row} from "./core";
import * as c from "./content";
import * as a from "./activity";
import * as l from "./library";
import * as m from "./moderation";
import * as e from "./edits";
import * as v from "./votes";
import * as k from "./contests";
import * as accounts from "./accounts";
export type Result={body:unknown;status?:number;idToken?:string;clearSession?:boolean};
const ok=(body:unknown,status=200):Result=>({body,status});
export async function publicRead(path:string[],p=new URLSearchParams()):Promise<unknown>{
 const [name,id,action]=path;
 if(action||path.length>2)fail(404,"Not found.");
 if(["playlists","tracks"].includes(name))return id?c.listingDetail(name,numeric(id)):c.directory(name,p,null);
 if(name==="profiles"&&id)return c.creator(numeric(id));
 if(name==="public-links"&&id)return l.publicLink(id);
 if(name==="indexable-content"&&!id)return c.indexable();
 fail(404,"Not found.")
}
export async function dispatch(path:string[],method:string,p:URLSearchParams,body:Row,u:Row|null):Promise<Result>{
 const [name,id,action]=path;
 if(path.length>3||!name)fail(404,"Not found.");
 if(!id&&method==="POST"&&["register","login"].includes(name)){const result=name==="register"?await accounts.registerAccount(body):await accounts.loginAccount(body);return {body:{user:result.user},status:name==="register"?201:200,idToken:result.idToken}}
 if(name==="logout"&&!id&&method==="POST")return {body:{},clearSession:true};
 if(name==="account"&&method==="POST"){
  if(id==="forgot"&&!action)return ok(await accounts.forgot(body));
  if(id==="reset"&&!action)return ok(await accounts.reset(body));
  if(id==="verify"&&action==="confirm")return ok(await accounts.verifyCode(body));
  if(id==="delete"&&!action){if(!u)fail(401,"Sign in to continue.");return {body:await accounts.deleteAccount(body,u),clearSession:true}}
  const user=requireUser(u);
  if(id==="verify"&&action==="request")return ok(await accounts.requestVerification(user));
  if(id==="export"&&!action)return ok(await accounts.exportAccount(body,user));
  fail(404,"Not found.");
 }
 if(["playlists","tracks"].includes(name)){
  if(method==="GET"&&!action)return ok(id?await c.listingDetail(name,numeric(id),u):await c.directory(name,p,u));
  const user=requireUser(u);
  if(!id&&method==="POST")return ok(await c.createListing(name,body,user),201);
  if(id&&!action&&method==="PATCH")return ok(await c.updateListing(name,numeric(id),body,user));
  if(id&&!action&&method==="DELETE"){await c.deleteListing(name,numeric(id),user);return {body:null,status:204}}
  if(name==="playlists"&&id&&method==="POST"){if(action==="favorite")return ok(await c.favorite(numeric(id),body,user));if(action==="verify")return ok(await m.verify(numeric(id),body,user),201)}
  fail(404,"Not found.");
 }
 if(method==="GET"&&["profiles","public-links","indexable-content"].includes(name))return ok(await publicRead(path,p));
 if(name==="edits"&&!id&&method==="GET")return ok({...await e.board(),contest:await k.current()});
 if(name==="winners"&&!id&&method==="GET")return ok(await k.winners(p));
 if(name==="rate"&&!id&&method==="GET")return ok(await v.ballot(u));
 const user=requireUser(u);
 if(name==="edits"&&!action){
  if(id==="mine"&&method==="GET")return ok(await e.mine(user));
  if(id==="submit"&&method==="POST")return ok(await e.submit(body,user),201);
  if(id==="feature"&&method==="POST")return ok(await e.feature(body,user),201);
  if(id==="remove"&&method==="POST")return ok(await e.unfeature(body,user));
  if(id==="contest"&&method==="POST")return ok(await k.create(body,user),201);
  if(id==="entries"&&method==="GET")return ok(await k.entries(user));
  if(id==="announce"&&method==="POST")return ok(await k.announce(body,user));
 }
 if(name==="rate"&&!action&&method==="POST"){
  if(id==="start")return ok(await v.start(body,user));
  if(id==="vote")return ok(await v.vote(body,user),201);
 }
 if(name==="profile"&&!id&&method==="PATCH")return ok(await accounts.updateProfile(body,user));
 if(name==="submissions"){
  if(!id&&method==="GET")return ok(await a.submissions(p,user));
  if(id==="send"&&!action&&method==="POST")return ok(await a.send(body,user),201);
  if(id&&action==="review"&&method==="POST")return ok(await a.review(numeric(id),body,user))
 }
 if(name==="favorites"&&!id&&method==="GET")return ok(await c.favorites(user));
 if(name==="following"&&!id&&method==="GET")return ok(await c.following(user));
 if(name==="follow"&&id&&!action&&method==="POST")return ok(await c.follow(numeric(id),body,user));
 if(name==="messages"&&!id){if(method==="GET")return ok(await a.messages(p,user));if(method==="POST")return ok(await a.message(body,user),201)}
 if(name==="contacts"&&!id&&method==="GET")return ok(await a.contacts(user));
 if(name==="notifications"&&!id&&["GET","POST"].includes(method))return ok(await a.notifications(user,method==="POST"));
 if(name==="stats"&&!id&&method==="GET")return ok(await a.stats(user));
 if(name==="report"&&!id&&method==="POST")return ok(await m.report(body,user),201);
 if(name==="moderation"&&!id){if(method==="GET")return ok(await m.adminList(p,user));if(method==="POST")return ok(await m.resolve(body,user))}
 if(["collections","smart-links"].includes(name)){
  const n=name==="collections"?"collections":"smart_links";
  if(method==="GET"&&!action)return ok(id?await l.libraryDetail(n,numeric(id),user):await l.libraryList(n,p,user));
  if(!id&&method==="POST")return ok(await l.libraryWrite(n,null,body,user),201);
  if(id&&!action&&method==="PATCH")return ok(await l.libraryWrite(n,numeric(id),body,user));
  if(id&&!action&&method==="DELETE"){await l.libraryDelete(n,numeric(id),user);return {body:null,status:204}}
  if(n==="collections"&&id&&action==="membership"&&method==="POST")return ok(await l.membership(numeric(id),body,user))
 }
 fail(404,"Not found.")
}
