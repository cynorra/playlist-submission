"use client";
import {useCallback,useEffect,useState,FormEvent} from "react";
import Link from "next/link";
import Contest,{type ContestInfo} from "./contest";

type Track={id:number;user:number;user_name:string;title:string;genre:string;spotify_url:string;sound:string;team:boolean;until:string};
type Board={contest:ContestInfo|null;points:{post:number;feature:number;referral:number};days:number;tracks:Track[];editors:{id:number;user:number;user_name:string;link:string}[];top:{user:number;user_name:string;total:number;posts:number}[]};
type Mine={balance:number;total:number;posts:{id:number;track_title:string;url:string;platform:string;status:string;note:string}[]};
type Me={id:number;admin?:boolean};

export default function Edits(){
 const [board,setBoard]=useState<Board|null>(null),[me,setMe]=useState<Me|null>(null),[mine,setMine]=useState<Mine|null>(null),[tracks,setTracks]=useState<{id:number;title:string}[]>([]),[csrf,setCsrf]=useState(""),[picked,setPicked]=useState<number|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const read=async(url:string)=>{const r=await fetch("/api/"+url,{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.detail);return d};
 const load=useCallback(async()=>{try{
  const [session,list]=await Promise.all([read("session/"),read("edits/")]);setCsrf(session.csrf);setMe(session.user);setBoard(list);
  if(session.user){const [m,t]=await Promise.all([read("edits/mine/"),read("tracks/?mine=1")]);setMine(m);setTracks(t.results||[])}
 }catch(e){setError((e as Error).message)}},[]);
 useEffect(()=>{load()},[load]);
 // An invite link is remembered in this browser until the invited member sends a first video.
 useEffect(()=>{const r=new URLSearchParams(location.search).get("ref");if(r&&/^\d{1,15}$/.test(r))localStorage.setItem("pb-ref",r)},[]);
 async function send(action:string,body:Record<string,unknown>,done:string,form?:HTMLFormElement){
  setBusy(true);setError("");setNotice("");
  try{const r=await fetch("/api/edits/"+action+"/",{method:"POST",headers:{"Content-Type":"application/json","X-CSRFToken":csrf},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.detail);form?.reset();setPicked(null);setNotice(done);await load()}
  catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 const fields=(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();return Object.fromEntries(new FormData(e.currentTarget).entries())};
 if(!board)return <p role="status">{error||"Loading featured tracks…"}</p>;
 return <>
  {notice&&<p role="status" className="alert">{notice}</p>}{error&&<p role="alert" className="alert">{error}</p>}
  {mine?<p><strong>Your points: {mine.balance}</strong> (earned in total: {mine.total})</p>:<p><Link prefetch={false} className="primary compact" href="/join">Join free to earn points</Link></p>}
  <p>An approved video earns {board.points.post} points. A {board.days}-day spot costs {board.points.feature}.</p>

  {me&&<><h2>Invite editors and artists</h2><p>When someone joins through your link and their first video is approved, you get {board.points.referral} points.</p>
   <p style={{overflowWrap:"anywhere"}}><code>{location.origin+"/edits?ref="+me.id}</code> <button type="button" className="secondary compact" onClick={()=>navigator.clipboard.writeText(location.origin+"/edits?ref="+me.id).then(()=>setNotice("Invite link copied."))}>Copy link</button></p></>}

  <Contest contest={board.contest} me={me} csrf={csrf} reload={load}/>

  <h2>Tracks to edit this week</h2>
  {!board.tracks.length&&<p>No track is featured right now. Check back soon.</p>}
  <div className="manage-list">{board.tracks.map(t=><div className="form-panel" key={t.id}>
   <h3>{t.title}</h3><p className="muted">{t.genre} · by {t.user_name} · {t.team?"Picked by the site team":"Spot bought with points"} · until {new Date(t.until).toLocaleDateString("en-US",{month:"short",day:"numeric"})}</p>
   <div className="hero-actions"><a className="secondary compact" href={t.sound} target="_blank" rel="noreferrer nofollow ugc">Get the audio</a><a className="text-link" href={t.spotify_url} target="_blank" rel="noreferrer">Listen on Spotify</a>
    {me&&me.id!==t.user&&<button type="button" className="primary compact" onClick={()=>setPicked(picked===t.id?null:t.id)}>Send my video</button>}
    {me?.admin&&<button type="button" className="secondary compact" disabled={busy} onClick={()=>send("remove",{id:t.id},"Removed.")}>Remove</button>}</div>
   {picked===t.id&&<form onSubmit={e=>{const d=fields(e);send("submit",{feature:t.id,url:d.url,disclosed:d.disclosed==="on",ref:localStorage.getItem("pb-ref")||undefined},"Sent. Points arrive after review.",e.currentTarget)}}>
    <label>Link to your video<input name="url" type="url" required placeholder="https://www.tiktok.com/@you/video/…"/></label>
    <label className="check"><input type="checkbox" name="disclosed" required/> The video says it is part of a sharing campaign (#ad)</label>
    <button className="primary" disabled={busy}>Send for review</button></form>}
  </div>)}</div>

  {!!board.editors.length&&<><h2>Editor spotlight</h2><ul>{board.editors.map(e=><li key={e.id}><a href={e.link} target="_blank" rel="noreferrer nofollow ugc">{e.user_name}</a>{me?.admin&&<> <button type="button" className="text-link" disabled={busy} onClick={()=>send("remove",{id:e.id},"Removed.")}>Remove</button></>}</li>)}</ul></>}
  {!!board.top.length&&<><h2>Most active sharers</h2><ol>{board.top.map(r=><li key={r.user}>{r.user_name}: {r.total} points, {r.posts} videos</li>)}</ol></>}

  {me&&mine&&<>
   <h2>Use your points</h2>
   <div className="role-grid">
    <div><h3>Feature your track</h3>{tracks.length?<form onSubmit={e=>{const d=fields(e);send("feature",{kind:"track",track:Number(d.track),sound:d.sound,rights:d.rights==="on"},"Your track is featured.",e.currentTarget)}}>
     <label>Track<select name="track" required>{tracks.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></label>
     <label>Where editors get the audio<input name="sound" type="url" required placeholder="TikTok sound, SoundCloud or Drive link"/></label>
     <label className="check"><input type="checkbox" name="rights" required/> I control this music and allow members to use it in short videos</label>
     <button className="primary" disabled={busy||(!me.admin&&mine.balance<board.points.feature)}>{me.admin?"Add as team pick":"Spend "+board.points.feature+" points"}</button></form>:<p>Add a track in <Link prefetch={false} href="/artist">Artist Studio</Link> first.</p>}</div>
    <div><h3>Editor spotlight</h3><form onSubmit={e=>{const d=fields(e);send("feature",{kind:"editor",link:d.link},"You are in the spotlight.",e.currentTarget)}}>
     <label>Your TikTok, Instagram or YouTube profile<input name="link" type="url" required placeholder="https://www.tiktok.com/@you"/></label>
     <button className="primary" disabled={busy||mine.balance<board.points.feature}>Spend {board.points.feature} points</button></form></div>
   </div>
   {!!mine.posts.length&&<><h2>Your videos</h2><ul>{mine.posts.map(p=><li key={p.id}><a href={p.url} target="_blank" rel="noreferrer">{p.platform} · {p.track_title}</a> — {p.status}{p.note?": "+p.note:""}</li>)}</ul></>}
  </>}
 </>
}
