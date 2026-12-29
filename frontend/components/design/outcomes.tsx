"use client";
import {useReducedMotion} from "motion/react";
import {BarChart,Bar,XAxis,YAxis,Tooltip,ResponsiveContainer,Cell} from "recharts";
export default function Outcomes({stats,curator}:{stats:Record<string,number>;curator:boolean}){
 const reduced=useReducedMotion();
 const prefix=curator?"received_":"sent_";
 const rows=[{name:"Pending",value:stats[prefix+"pending"]??0,color:"#d5af6c"},{name:"Accepted",value:stats[prefix+"accepted"]??0,color:"var(--accent-text)"},{name:"Declined",value:stats[prefix+"declined"]??0,color:"#cf8487"},{name:"Withdrawn",value:stats[prefix+"withdrawn"]??0,color:"var(--subtle)"}];
 const total=rows.reduce((n,r)=>n+r.value,0);
 return <section className="outcomes-panel"><div className="outcomes-copy"><h2>Submission overview</h2><p className="muted">{curator?"All submissions to your playlists":"All your track pitches"} by current status.</p>{total>0?<div className="outcomes-key">{rows.map(r=><div key={r.name}><span><i style={{background:r.color}}/>{r.name}</span><strong>{r.value}</strong></div>)}</div>:<p className="outcomes-empty">No submissions yet. Your activity will appear here as it happens.</p>}</div>{total>0&&<div className="outcomes-chart" aria-hidden="true"><ResponsiveContainer width="100%" height={150}><BarChart data={rows} layout="vertical" margin={{left:0,right:12,top:2,bottom:2}}><XAxis type="number" hide allowDecimals={false}/><YAxis type="category" dataKey="name" hide/><Tooltip cursor={false} contentStyle={{background:"var(--surface)",color:"var(--text)",border:"1px solid var(--border)",borderRadius:8}} itemStyle={{color:"var(--text)"}}/><Bar dataKey="value" name="Submissions" radius={[0,5,5,0]} barSize={16} isAnimationActive={!reduced}>{rows.map(r=><Cell key={r.name} fill={r.color}/>)}</Bar></BarChart></ResponsiveContainer></div>}</section>
}
