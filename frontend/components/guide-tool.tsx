"use client";

import {useState,type ChangeEvent} from "react";
import {buildDescription,checkOffer,compareCredits,draftReply,joinsAfterMove,pressOrders,pressPage,priceRelease,scorePlaylist,sourceRows,splitSources,wrongArtist,type Reader,checkBio,checkCanvas,checklistDates,checkIsrc,checkLink,checkPitch,comparePeriods,editorialDates,shiftDate,showDate,splitTotal,toolSlugs,type ToolSlug} from "./guide-tool-logic";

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

const Field=({label,value,set,rows}:{label:string;value:string;set:(v:string)=>void;rows?:number})=>
 <label>{label}{rows?<textarea rows={rows} value={value} onChange={e=>set(e.target.value)}/>:<input value={value} onChange={e=>set(e.target.value)}/>}</label>;
const List=({items}:{items:string[]})=><ul>{items.map((n,i)=><li key={i}>{n}</li>)}</ul>;
const Out=({text}:{text:string})=><div role="status">{text&&<><p className="tool-output">{text}</p><p className="muted">{text.length.toLocaleString("en-US")} characters. Select the text to copy it.</p></>}</div>;
function useFields(){const [v,setV]=useState<Record<string,string>>({});return [v,(k:string)=>({value:v[k]||"",set:(x:string)=>setV(old=>({...old,[k]:x}))})] as const}

function Price(){
 const [v,f]=useFields();
 const lines=priceRelease(Number(v.n),Number(v.m||15));
 return <>
  <Field label="How many curators should hear the song? (1 to 500)" {...f("n")}/>
  <Field label="Minutes you would spend on each yourself (15 if empty)" {...f("m")}/>
  <div role="status">{lines&&<><List items={lines}/><p className="muted">Prices as published on 28 December 2026. Open the sources below before paying.</p></>}</div>
 </>;
}

function Reply(){
 const [v,f]=useFields();const [accept,setAccept]=useState(false);
 return <>
  <label>Decision<select value={accept?"a":"d"} onChange={e=>setAccept(e.target.value==="a")}><option value="d">Decline</option><option value="a">Accept</option></select></label>
  <Field label="What you heard, with a time if you can" {...f("heard")}/>
  {!accept&&<Field label="The rule in your brief that it meets" {...f("rule")}/>}
  <Field label={accept?"Where and when it goes in":"What you would welcome instead (only if true)"} {...f("next")}/>
  <Out text={draftReply(accept,v.heard||"",v.rule||"",v.next||"")}/>
 </>;
}

function Score(){
 const [on,setOn]=useState<boolean[]>([false,false,false,false,false]);
 const questions=["The owner invites submissions","Their written rules exclude something in my song","My opening would suit the list","My loudest or fullest part would suit it","It was updated in the last few months"];
 return <>
  {questions.map((q,i)=><label key={q} className="tool-check"><input type="checkbox" checked={on[i]} onChange={()=>setOn(on.map((x,j)=>j===i?!x:x))}/>{q}</label>)}
  <div role="status"><p>{scorePlaylist(on[0],on[1],on.slice(2).filter(Boolean).length)}</p></div>
 </>;
}

function Description(){
 const [v,f]=useFields();const result=buildDescription(v.moment||"",v.sound||"",v.exclude||"");
 return <>
  <Field label="When would someone press play? (a slow breakfast)" {...f("moment")}/>
  <Field label="What does it sound like? (soft piano and small ensembles)" {...f("sound")}/>
  <Field label="What would not belong? (sung words)" {...f("exclude")}/>
  <Out text={result.text}/>{result.notes.length>0&&<List items={result.notes}/>}
 </>;
}

function Offer(){
 const [text,setText]=useState("");const notes=checkOffer(text);
 return <>
  <Field label="Paste the message" rows={6} value={text} set={setText}/>
  <div role="status">{text.trim()&&(notes.length?<List items={notes}/>:<p>None of the common phrases found. That does not make it safe: ask the questions in this guide.</p>)}</div>
 </>;
}

function Press(){
 const [v,f]=useFields();const [reader,setReader]=useState<Reader>("Writer");
 return <>
  <label>Who is it for?<select value={reader} onChange={e=>setReader(e.target.value as Reader)}>{Object.keys(pressOrders).map(k=><option key={k}>{k}</option>)}</select></label>
  {pressOrders[reader].map(k=><Field key={k} label={k} {...f(k)}/>)}
  <Out text={pressPage(reader,v)}/>
 </>;
}

function Joins(){
 const [v,f]=useFields();
 const tracks=(v.list||"").split("\n").map(t=>t.trim()).filter(Boolean);
 const joins=joinsAfterMove(tracks,Number(v.from)-1,Number(v.to)-1);
 return <>
  <Field label="Current order, one song per line" rows={6} {...f("list")}/>
  <Field label="Position of the song you are moving (number)" {...f("from")}/>
  <Field label="Position it should end up in (number)" {...f("to")}/>
  <div role="status">{joins.length>0&&<><p>Replay these joins:</p><List items={joins}/></>}</div>
 </>;
}

function Report(){
 const [v,f]=useFields();const [branch,setBranch]=useState<"elsewhere"|"stranger"|"split">("elsewhere");
 return <>
  <label>What is wrong?<select value={branch} onChange={e=>setBranch(e.target.value as typeof branch)}><option value="elsewhere">My release is on someone else&apos;s page</option><option value="stranger">A stranger&apos;s release is on my page</option><option value="split">My songs are split across two pages</option></select></label>
  <Field label="Link to the affected release" {...f("release")}/>
  {branch!=="stranger"&&<Field label="Link to the page it shows under now" {...f("shown")}/>}
  <Field label="Link to your artist page" {...f("ours")}/>
  <Field label="Distributor and reference (optional)" {...f("distributor")}/>
  <Out text={wrongArtist(branch,{release:v.release||"",shown:v.shown||"",ours:v.ours||"",distributor:v.distributor||""})}/>
 </>;
}

function Sources(){
 const [v,setV]=useState<string[]>(sourceRows.map(()=>""));
 const r=splitSources(v.map(Number));
 return <>
  {sourceRows.map(([label],i)=><label key={label}>{label}, streams<input type="number" min="0" inputMode="numeric" value={v[i]} onChange={e=>setV(v.map((x,j)=>j===i?e.target.value:x))}/></label>)}
  <div role="status">{r.total>0&&<p>Active {r.active}, programmed {r.programmed}, total {r.total}. {r.total<50?"With fewer than about fifty plays, keep the counts and leave the percentage out.":"Active share "+r.share+"%."}</p>}</div>
 </>;
}

function Credits(){
 const [v,f]=useFields();const r=compareCredits(v.want||"",v.have||"");
 const message=r.ready&&r.changes.length?"Track: [track link]\nPlease resend metadata with these corrections:\n"+r.changes.filter(c=>!c.startsWith("Check ")).map((c,i)=>i+1+". "+c).join("\n"):"";
 return <>
  <Field label="Approved session sheet, one “Role: Name” per line" rows={5} {...f("want")}/>
  <Field label="Credits shown now, same format" rows={5} {...f("have")}/>
  <div role="status">{r.ready&&(r.changes.length?<List items={r.changes}/>:<p>The two lists match.</p>)}</div>
  {message.includes("\n1. ")&&<pre className="tool-output">{message}</pre>}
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
  case "free-vs-paid-playlist-submission":return <Price/>;
  case "curator-review-workflow":return <Reply/>;
  case "find-playlist-curators":return <Score/>;
  case "playlist-description":return <Description/>;
  case "playlist-promotion-red-flags":return <Offer/>;
  case "music-press-kit":return <Press/>;
  case "playlist-sequencing":return <Joins/>;
  case "spotify-wrong-artist":return <Report/>;
  case "spotify-stream-sources":return <Sources/>;
  case "spotify-song-credits":return <Credits/>;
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
