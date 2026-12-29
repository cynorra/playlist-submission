"use client";
import {useCallback,useEffect,useState,FormEvent} from "react";
import Link from "next/link";

export type ContestInfo={id:number;title:string;spotify_url:string;sound:string;ends:string;open:boolean};
type Entry={id:number;user_name:string;url:string;platform:string};

export default function Contest({contest,me,csrf,reload}:{contest:ContestInfo|null;me:{admin?:boolean}|null;csrf:string;reload:()=>Promise<void>}){
 const [entries,setEntries]=useState<Entry[]>([]),[picked,setPicked]=useState<number[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const admin=!!me?.admin,id=contest?.id;
 const loadEntries=useCallback(async()=>{if(!admin||!id)return;const r=await fetch("/api/edits/entries/",{cache:"no-store"});if(r.ok)setEntries(await r.json())},[admin,id]);
 useEffect(()=>{loadEntries()},[loadEntries]);
 async function send(action:string,body:unknown,done:string){
  setBusy(true);setError("");setNotice("");
  try{const r=await fetch("/api/edits/"+action+"/",{method:"POST",headers:{"Content-Type":"application/json","X-CSRFToken":csrf},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.detail);setNotice(done);setPicked([]);await reload();await loadEntries();return true}
  catch(e){setError((e as Error).message);return false}finally{setBusy(false)}
 }
 const fields=(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();return Object.fromEntries(new FormData(e.currentTarget).entries())};
 return <>
  <h2>This week’s edit contest</h2>
  {notice&&<p role="status" className="alert">{notice}</p>}{error&&<p role="alert" className="alert">{error}</p>}
  {contest?<div className="form-panel">
   <h3>{contest.title}</h3>
   <p className="muted">{contest.open?"Open until "+new Date(contest.ends).toLocaleDateString("en-US",{month:"short",day:"numeric"}):"Closed. Winners are being chosen."}</p>
   <div className="hero-actions"><a className="secondary compact" href={contest.sound} target="_blank" rel="noreferrer nofollow ugc">Get the audio</a><a className="text-link" href={contest.spotify_url} target="_blank" rel="noreferrer">Listen on Spotify</a></div>
   {contest.open&&me&&!admin&&<form onSubmit={async e=>{const form=e.currentTarget,d=fields(e);if(await send("submit",{contest:contest.id,url:d.url,disclosed:d.disclosed==="on",ref:localStorage.getItem("pb-ref")||undefined},"Entry sent. It joins the contest after review."))form.reset()}}>
    <label>Link to your entry<input name="url" type="url" required placeholder="https://www.tiktok.com/@you/video/…"/></label>
    <label className="check"><input type="checkbox" name="disclosed" required/> The video says it is part of a sharing campaign (#ad)</label>
    <button className="primary" disabled={busy}>Enter the contest</button></form>}
   {!me&&contest.open&&<p><Link prefetch={false} className="primary compact" href="/join">Join free to enter</Link></p>}
  </div>:<p>No contest is running right now. Past winners are on the <Link prefetch={false} href="/winners">Winners page</Link>.</p>}
  {admin&&!contest&&<form className="form-panel" onSubmit={e=>{const d=fields(e);send("contest",d,"Contest started for seven days.")}}>
   <h3>Start a contest</h3>
   <label>Title<input name="title" required maxLength={80} placeholder="Week 1: Night drive"/></label>
   <label>Spotify track link<input name="spotify_url" type="url" required/></label>
   <label>Where editors get the audio<input name="sound" type="url" required/></label>
   <button className="primary" disabled={busy}>Start</button></form>}
  {admin&&contest&&<div className="form-panel"><h3>Pick winners</h3>
   <p className="muted">Tick up to three approved entries, best first.</p>
   {entries.map(v=><label key={v.id} className="check"><input type="checkbox" checked={picked.includes(v.id)} disabled={!picked.includes(v.id)&&picked.length>=3} onChange={e=>setPicked(p=>e.target.checked?[...p,v.id]:p.filter(x=>x!==v.id))}/>{picked.includes(v.id)?"#"+(picked.indexOf(v.id)+1)+" ":""}{v.user_name} <a href={v.url} target="_blank" rel="noreferrer">watch on {v.platform}</a></label>)}
   {!entries.length&&<p>No approved entries yet.</p>}
   <button type="button" className="primary" disabled={busy||!picked.length} onClick={()=>send("announce",{contest:contest.id,posts:picked},"Winners announced.")}>Announce winners</button></div>}
 </>
}
