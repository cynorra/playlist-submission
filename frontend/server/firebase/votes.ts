import "server-only";
import {z} from "zod";
import {active,activeOwners,batchById,data,eq,fail,firebase,must,numeric,parse,query,ref,sort,stamp,type Row} from "./core";

// Listen-and-vote on public tracks. Deliberately earns nothing: rewarding Spotify listening is artificial streaming.
export const LISTEN_SECONDS=35;
const card=({id,owner,owner_name,title,genre,spotify_url}:Row)=>({id,owner,owner_name,title,genre,spotify_url});

export async function ballot(u:Row|null){
 const [recent,best,voted]=await Promise.all([
  data(sort(eq("tracks","public",true)).limit(100)),
  data(query("track_scores").orderBy("likes","desc").limit(20)),
  u?data(eq("track_votes","user",u.id).limit(1000)):Promise.resolve([] as Row[]),
 ]);
 const done=new Set(voted.map(v=>v.track));
 const queue=(await activeOwners(recent)).filter(t=>t.owner!==u?.id&&!done.has(t.id)).slice(0,20).map(card);
 const scored=await batchById("tracks",best.map(s=>s.track));
 const shown=await activeOwners(best.map(s=>scored.get(s.track)).filter((t):t is Row=>!!t&&t.public===true));
 const top=shown.map(t=>({...card(t),likes:best.find(s=>s.track===t.id)!.likes})).filter(t=>t.likes>0).slice(0,10);
 let yours:Row[]=[];
 if(u){
  const own=await data(eq("tracks","owner",u.id).limit(30)),scores=await batchById("track_scores",own.map(t=>t.id));
  // batchById keys rows by their id field, which track_scores sets to the track id.
  yours=own.map(t=>({id:t.id,title:t.title,likes:scores.get(t.id)?.likes||0,dislikes:scores.get(t.id)?.dislikes||0}));
 }
 return {seconds:LISTEN_SECONDS,queue,top,yours}
}
export async function start(body:Row,u:Row){
 const track=numeric(body.track),t=await must("tracks",track);if(!t.public||t.owner===u.id)fail(404,"Not found.");
 // One listen per member at a time: starting another song replaces the running timer.
 await ref("track_listens",String(u.id)).set({user:u.id,track,started:Date.now()});
 return {seconds:LISTEN_SECONDS}
}
export async function vote(body:Row,u:Row){
 const track=numeric(body.track),liked=parse(z.boolean(),body.liked),key=u.id+"_"+track;
 await firebase().db.runTransaction(async tx=>{
  await active(tx,u);
  const t=await must("tracks",track,tx);if(!t.public||t.owner===u.id)fail(404,"Not found.");
  const listen=await tx.get(ref("track_listens",String(u.id))),old=await tx.get(ref("track_votes",key)),score=await tx.get(ref("track_scores",track));
  if(old.exists)fail(400,"You already rated this track.");
  if(!listen.exists||listen.data()!.track!==track||Date.now()-listen.data()!.started<LISTEN_SECONDS*1000)fail(400,"Listen for at least "+LISTEN_SECONDS+" seconds before rating.");
  const s=score.data()||{id:track,track,likes:0,dislikes:0};
  tx.create(ref("track_votes",key),{user:u.id,track,liked,created:stamp()});
  tx.set(ref("track_scores",track),{...s,likes:s.likes+(liked?1:0),dislikes:s.dislikes+(liked?0:1)});
  tx.delete(ref("track_listens",String(u.id)));
 });
 return {saved:true}
}
