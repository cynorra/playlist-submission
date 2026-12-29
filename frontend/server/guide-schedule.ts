import "server-only";
import {guides,type Guide} from "../components/editorial";

// Publishing rule: at most two guides go live per day, in the order of the guide array.
export const PER_DAY=2;
// GUIDES_LAUNCH_DATE (YYYY-MM-DD, UTC) is the day the site goes live. Set it once, to that day.
// Unset or invalid: only the first two guides are public, so a misconfiguration can never bulk publish.
function launchDay():number|null{
 const raw=process.env.GUIDES_LAUNCH_DATE?.trim();
 if(!raw||!/^\d{4}-\d{2}-\d{2}$/.test(raw))return null;
 const time=Date.parse(raw+"T00:00:00Z");
 return Number.isNaN(time)?null:time;
}
export type PublishedGuide=Guide&{published:string|null};
export function publishedGuides(now=Number(process.env.PB_SNAPSHOT_NOW)||Date.now()):PublishedGuide[]{
 const launch=launchDay();
 if(launch===null)return guides.slice(0,PER_DAY).map(g=>({...g,published:null}));
 return guides.flatMap((g,i)=>{
  const day=launch+Math.floor(i/PER_DAY)*86_400_000;
  return day<=now?[{...g,published:new Date(day).toISOString().slice(0,10)}]:[];
 });
}
