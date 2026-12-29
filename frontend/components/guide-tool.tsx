"use client";

import {useState,type ChangeEvent} from "react";
import {checkBio,checkCanvas,checklistDates,checkIsrc,checkLink,checkPitch,comparePeriods,editorialDates,shiftDate,showDate,splitTotal,toolSlugs,type ToolSlug} from "./guide-tool-logic";

function Dates({steps}:{steps:[string,number][]}){
 const [release,setRelease]=useState("");
 return <>
  <label>Release date<input type="date" value={release} onChange={e=>setRelease(e.target.value)}/></label>
  <div role="status">{shiftDate(release,0)&&<ul>{steps.map(([label,days])=>{const d=shiftDate(release,days)!;return <li key={label}><strong>{showDate(d)}</strong>: {label}{d.getTime()+86_400_000<Date.now()?" (already past)":""}</li>})}</ul>}</div>
 </>;
}

function Text({label,rows,limit,check}:{label:string;rows:number;limit:number;check:(t:string)=>string[]}){
 const [text,setText]=useState("");
 const notes=check(text);
 return <>
  <label>{label}<textarea rows={rows} value={text} onChange={e=>setText(e.target.value)}/></label>
  <div role="status">{text.trim()&&<><p>{text.trim().length} of {limit.toLocaleString("en-US")} characters.</p>{notes.length?<ul>{notes.map(n=><li key={n}>{n}</li>)}</ul>:<p>Nothing to flag. Read it once more as the person receiving it.</p>}</>}</div>
 </>;
}

function One({label,placeholder,check}:{label:string;placeholder:string;check:(t:string)=>{message:string;clean?:string}}){
 const [value,setValue]=useState("");
 const result=value.trim()?check(value):null;
 return <>
  <label>{label}<input value={value} placeholder={placeholder} onChange={e=>setValue(e.target.value)}/></label>
  <div role="status">{result&&<><p>{result.message}</p>{result.clean&&<p className="tool-output">{result.clean}</p>}</>}</div>
 </>;
}

function Periods(){
 const [v,setV]=useState(["","","",""]);
 const result=v.every(x=>x!=="")?comparePeriods(Number(v[0]),Number(v[1]),Number(v[2]),Number(v[3])):null;
 return <>
  {["Streams, this period","Listeners, this period","Streams, period before","Listeners, period before"].map((label,i)=>
   <label key={label}>{label}<input type="number" min="0" inputMode="numeric" value={v[i]} onChange={e=>setV(v.map((x,j)=>j===i?e.target.value:x))}/></label>)}
  <div role="status">{result&&<p>{result}</p>}</div>
 </>;
}

function Splits(){
 const [shares,setShares]=useState(["",""]);
 const result=splitTotal(shares);
 return <>
  {shares.map((share,i)=><label key={i}>Writer {i+1}, share in %<input inputMode="decimal" value={share} onChange={e=>setShares(shares.map((x,j)=>j===i?e.target.value:x))}/></label>)}
  {shares.length<8&&<button type="button" className="secondary compact" onClick={()=>setShares([...shares,""])}>Add a writer</button>}
  <div role="status">{shares.some(Boolean)&&<p>Total {result.total}%. {result.message}</p>}</div>
 </>;
}

function Canvas(){
 const [report,setReport]=useState<string[]>([]);
 function read(e:ChangeEvent<HTMLInputElement>){
  const file=e.target.files?.[0];setReport([]);if(!file)return;
  const url=URL.createObjectURL(file),video=file.type.startsWith("video/");
  const done=(w:number,h:number,s:number|null)=>{URL.revokeObjectURL(url);const notes=checkCanvas(w,h,s);setReport([w+" × "+h+" pixels"+(s===null?"":", "+s.toFixed(1)+" seconds"),...(notes.length?notes:["Size and length fit the specification."])])};
  const fail=()=>{URL.revokeObjectURL(url);setReport(["This browser could not read the file."])};
  if(video){const el=document.createElement("video");el.preload="metadata";el.onloadedmetadata=()=>done(el.videoWidth,el.videoHeight,el.duration);el.onerror=fail;el.src=url}
  else{const el=new Image();el.onload=()=>done(el.naturalWidth,el.naturalHeight,null);el.onerror=fail;el.src=url}
 }
 return <>
  <label>Video or JPG file<input type="file" accept="video/mp4,image/jpeg" onChange={read}/></label>
  <div role="status">{report.length>0&&<ul>{report.map(n=><li key={n}>{n}</li>)}</ul>}</div>
 </>;
}

function body(slug:ToolSlug){
 switch(slug){
  case "playlist-submission-guide":return <Text label="Your pitch" rows={6} limit={1000} check={checkPitch}/>;
  case "spotify-artist-bio":return <Text label="Your bio" rows={8} limit={1500} check={checkBio}/>;
  case "where-to-submit-music-free":case "spotify-editorial-pitch":return <Dates steps={editorialDates}/>;
  case "independent-release-checklist":return <Dates steps={checklistDates}/>;
  case "spotify-track-link":return <One label="Paste the link" placeholder="https://open.spotify.com/track/…" check={checkLink}/>;
  case "isrc-codes":return <One label="ISRC" placeholder="Twelve characters, hyphens allowed" check={checkIsrc}/>;
  case "spotify-streams-vs-listeners":return <Periods/>;
  case "song-split-sheet":return <Splits/>;
  case "spotify-canvas":return <Canvas/>;
 }
}

export default function GuideTool({slug}:{slug:string}){
 if(!(slug in toolSlugs))return null;
 const key=slug as ToolSlug;
 return <section className="guide-tool" aria-labelledby="guide-tool-title">
  <h2 id="guide-tool-title">{toolSlugs[key]}</h2>
  <p className="muted">Runs in your browser. Nothing you enter or choose is sent to us.</p>
  {body(key)}
 </section>;
}
