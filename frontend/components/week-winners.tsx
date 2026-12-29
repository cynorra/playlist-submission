"use client";
import {useEffect,useState} from "react";
import Link from "next/link";

type Contest={id:number;title:string;winners:{rank:number;user:number;user_name:string}[]};

export default function WeekWinners(){
 const [contest,setContest]=useState<Contest|null>(null);
 useEffect(()=>{fetch("/api/winners/?latest=1").then(r=>r.ok?r.json():null).then(d=>setContest(d?.contests?.[0]||null)).catch(()=>{})},[]);
 if(!contest)return null;
 return <section className="section"><div className="section-heading"><div><h2>This week’s winning edits</h2><p className="muted">{contest.title}</p></div><Link prefetch={false} href="/winners" className="text-link">All winners</Link></div>
  <ol>{contest.winners.map(w=><li key={w.user}><Link prefetch={false} href={"/winners?editor="+w.user}>{w.user_name}</Link></li>)}</ol></section>
}
