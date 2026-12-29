"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import Link from "next/link";
import ShareCard from "./share-card";

type Track={id:number;owner_name:string;title:string;genre:string;spotify_url:string};
type Ballot={seconds:number;queue:Track[];top:(Track&{likes:number})[];yours:{id:number;title:string;likes:number;dislikes:number}[]};

export default function Rate(){
 const [ballot,setBallot]=useState<Ballot|null>(null),[signedIn,setSignedIn]=useState(false),[csrf,setCsrf]=useState(""),[skipped,setSkipped]=useState<number[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const load=useCallback(async()=>{try{
  const read=async(url:string)=>{const r=await fetch("/api/"+url,{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.detail);return d};
  const [session,b]=await Promise.all([read("session/"),read("rate/")]);setCsrf(session.csrf);setSignedIn(!!session.user);setBallot(b);
 }catch(e){setError((e as Error).message)}},[]);
 useEffect(()=>{load()},[load]);
 const track=ballot?.queue.find(t=>!skipped.includes(t.id));
 const post=async(action:string,body:unknown)=>{const r=await fetch("/api/rate/"+action+"/",{method:"POST",headers:{"Content-Type":"application/json","X-CSRFToken":csrf},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.detail);return d};
 // We cannot see Spotify, so we time how long the member stays away from this page after opening the song.
 // Coming back early throws the attempt away. The server checks the elapsed time again when the vote arrives.
 const [phase,setPhase]=useState<"idle"|"away"|"early"|"done">("idle"),[need,setNeed]=useState(35),leftAt=useRef(0);
 useEffect(()=>{if(phase!=="away")return;
  const check=()=>{
   const here=document.visibilityState==="visible"&&document.hasFocus();
   if(!here){leftAt.current||=Date.now();return}
   if(leftAt.current){setPhase(Date.now()-leftAt.current>=need*1000?"done":"early");leftAt.current=0}
  };
  const events=["blur","focus","visibilitychange"];
  events.forEach(e=>window.addEventListener(e,check,true));
  return()=>events.forEach(e=>window.removeEventListener(e,check,true));
 },[phase,need]);
 const reset=()=>{leftAt.current=0;setPhase("idle");setError("")};
 async function begin(){if(!track||!signedIn)return;reset();setPhase("away");try{const d=await post("start",{track:track.id});setNeed(d.seconds)}catch(e){setPhase("idle");setError((e as Error).message)}}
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
   {signedIn&&phase==="idle"&&<p className="muted">Spotify opens separately. Press play there and come back after at least {need} seconds.</p>}
   {phase==="away"&&<p role="status">Press play on Spotify and stay there for at least {need} seconds.</p>}
   {phase==="early"&&<p role="alert" className="alert">You came back too soon. Open the song again and listen for at least {need} seconds.</p>}
   {phase==="done"&&<><p><strong>Did you like it?</strong></p><div className="hero-actions"><button type="button" className="primary compact" disabled={busy} onClick={()=>vote(true)}>I liked it</button><button type="button" className="secondary compact" disabled={busy} onClick={()=>vote(false)}>Not for me</button></div></>}
  </div>:<p>No new songs to rate right now. Check back soon.</p>}
  {!!ballot.top.length&&<><h2>Most liked</h2><ol>{ballot.top.map(t=><li key={t.id}><a href={t.spotify_url} target="_blank" rel="noreferrer">{t.title}</a> by {t.owner_name}: {t.likes} likes</li>)}</ol></>}
  {!!ballot.yours.length&&<><h2>How your tracks are doing</h2><p className="muted">A share card appears once a track has five ratings.</p><ul>{ballot.yours.map(t=><li key={t.id}>{t.title}: {t.likes} liked, {t.dislikes} not for them{t.likes+t.dislikes>=5&&<> <ShareCard big={Math.round(100*t.likes/(t.likes+t.dislikes))+"%"} line="of listeners liked my song" detail={t.title+" · "+(t.likes+t.dislikes)+" ratings"} path="/rate"/></>}</li>)}</ul></>}
 </>
}
