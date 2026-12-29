"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import ShareCard from "./share-card";

type Data={contests:{id:number;title:string;winners:{rank:number;user:number;user_name:string;url:string;platform:string}[]}[];editor?:{id:number;username:string;videos:{id:number;track_title:string;url:string;platform:string}[]}};

export default function Winners(){
 const [data,setData]=useState<Data|null>(null),[me,setMe]=useState<number|null>(null),[error,setError]=useState(""),[copied,setCopied]=useState(false);
 useEffect(()=>{
  const editor=new URLSearchParams(location.search).get("editor");
  fetch("/api/winners/"+(editor?"?editor="+encodeURIComponent(editor):""),{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.detail);setData(d)}).catch(e=>setError(e.message));
  fetch("/api/session/",{cache:"no-store"}).then(r=>r.json()).then(d=>setMe(d.user?.id||null)).catch(()=>{});
 },[]);
 if(!data)return <p role="status">{error||"Loading winners…"}</p>;
 const e=data.editor;
 return <>
  {e&&<><h2>{e.username}</h2><p><button type="button" className="secondary compact" onClick={()=>navigator.clipboard.writeText(location.href).then(()=>setCopied(true))}>{copied?"Link copied":"Copy portfolio link"}</button> <a className="text-link" href="/winners">All winners</a></p></>}
  {!data.contests.length&&<p>{e?"No contest placings yet.":"No winners yet. The first contest is on the way."}</p>}
  {data.contests.map(c=><section key={c.id}><h2>{c.title}</h2><ul>{c.winners.map(w=><li key={w.user}>#{w.rank} <a href={"/winners?editor="+w.user}>{w.user_name}</a> · <a href={w.url} target="_blank" rel="noreferrer nofollow ugc">watch on {w.platform}</a>{me===w.user&&<> <ShareCard big={"#"+w.rank} line="in the weekly edit contest" detail={c.title} path={"/winners?editor="+w.user}/></>}</li>)}</ul></section>)}
  {e&&!!e.videos.length&&<><h2>Approved edits</h2><ul>{e.videos.map(v=><li key={v.id}><a href={v.url} target="_blank" rel="noreferrer nofollow ugc">{v.track_title} on {v.platform}</a></li>)}</ul></>}
 </>
}
