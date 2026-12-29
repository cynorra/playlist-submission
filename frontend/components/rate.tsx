"use client";
import {useCallback,useEffect,useState} from "react";
import Link from "next/link";

type Track={id:number;owner_name:string;title:string;genre:string;spotify_url:string};
type Ballot={seconds:number;queue:Track[];top:(Track&{likes:number})[];yours:{id:number;title:string;likes:number;dislikes:number}[]};

export default function Rate(){
 const [ballot,setBallot]=useState<Ballot|null>(null),[signedIn,setSignedIn]=useState(false),[csrf,setCsrf]=useState(""),[skipped,setSkipped]=useState<number[]>([]),[left,setLeft]=useState<number|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const load=useCallback(async()=>{try{
  const read=async(url:string)=>{const r=await fetch("/api/"+url,{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.detail);return d};
  const [session,b]=await Promise.all([read("session/"),read("rate/")]);setCsrf(session.csrf);setSignedIn(!!session.user);setBallot(b);
 }catch(e){setError((e as Error).message)}},[]);
 useEffect(()=>{load()},[load]);
 // The countdown only drives the screen; the server checks the elapsed time again when the vote arrives.
 const [until,setUntil]=useState(0);
 useEffect(()=>{if(!until)return;const tick=()=>setLeft(Math.max(0,Math.ceil((until-Date.now())/1000)));tick();const t=setInterval(tick,500);return()=>clearInterval(t)},[until]);
 const track=ballot?.queue.find(t=>!skipped.includes(t.id));
 const post=async(action:string,body:unknown)=>{const r=await fetch("/api/rate/"+action+"/",{method:"POST",headers:{"Content-Type":"application/json","X-CSRFToken":csrf},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.detail);return d};
 const reset=()=>{setUntil(0);setLeft(null);setError("")};
 async function begin(){if(!track||!signedIn)return;try{const d=await post("start",{track:track.id});setUntil(Date.now()+(d.seconds+1)*1000)}catch(e){setError((e as Error).message)}}
 async function vote(liked:boolean){if(!track)return;setBusy(true);try{await post("vote",{track:track.id,liked});reset();await load()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 if(!ballot)return <p role="status">{error||"Loading songs…"}</p>;
 return <>
  {error&&<p role="alert" className="alert">{error}</p>}
  {track?<div className="form-panel">
   <h2>{track.title}</h2><p className="muted">{track.genre} · by {track.owner_name}</p>
   {signedIn?<div className="hero-actions">
    <a className="primary compact" href={track.spotify_url} target="_blank" rel="noreferrer" onClick={begin}>Listen on Spotify</a>
    <button type="button" className="secondary compact" onClick={()=>{reset();setSkipped(s=>[...s,track.id])}}>Skip</button>
   </div>:<p><Link prefetch={false} className="primary compact" href="/join">Join free to rate songs</Link></p>}
   {left!==null&&left>0&&<p role="status">Keep listening. You can answer in {left} seconds.</p>}
   {left===0&&<><p><strong>Did you like it?</strong></p><div className="hero-actions"><button type="button" className="primary compact" disabled={busy} onClick={()=>vote(true)}>I liked it</button><button type="button" className="secondary compact" disabled={busy} onClick={()=>vote(false)}>Not for me</button></div></>}
  </div>:<p>No new songs to rate right now. Check back soon.</p>}
  {!!ballot.top.length&&<><h2>Most liked</h2><ol>{ballot.top.map(t=><li key={t.id}><a href={t.spotify_url} target="_blank" rel="noreferrer">{t.title}</a> by {t.owner_name}: {t.likes} likes</li>)}</ol></>}
  {!!ballot.yours.length&&<><h2>How your tracks are doing</h2><ul>{ballot.yours.map(t=><li key={t.id}>{t.title}: {t.likes} liked, {t.dislikes} not for them</li>)}</ul></>}
 </>
}
