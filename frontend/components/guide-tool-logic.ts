// Pure checks behind the tools inside guides. Every limit here is one the guide itself states and sources.
const DAY=86_400_000;
export const toolSlugs={
 "playlist-submission-guide":"Check your pitch before sending",
 "where-to-submit-music-free":"Count back from your release date",
 "spotify-editorial-pitch":"Count back from your release date",
 "independent-release-checklist":"Put your own dates on the checklist",
 "spotify-streams-vs-listeners":"Compare two periods of your own",
 "spotify-track-link":"Check the link you copied",
 "isrc-codes":"Check the shape of an ISRC",
 "song-split-sheet":"Check that the shares add up",
 "spotify-canvas":"Check a Canvas file",
 "spotify-artist-bio":"Count and check your bio",
 "free-vs-paid-playlist-submission":"Price the same release your way",
 "curator-review-workflow":"Draft a reply from your decision",
 "find-playlist-curators":"Score one playlist before you write",
 "playlist-description":"Build a description from three answers",
 "playlist-promotion-red-flags":"Paste an offer and see what to question",
 "music-press-kit":"Order your press page for one reader",
 "playlist-sequencing":"Which joins to replay after a move",
 "spotify-wrong-artist":"Write the report",
 "spotify-stream-sources":"Split your own sources into active and programmed",
 "spotify-song-credits":"Compare your session sheet with what is shown",
} as const;
export type ToolSlug=keyof typeof toolSlugs;

export function shiftDate(iso:string,days:number){
 const time=Date.parse(iso+"T00:00:00Z");
 return Number.isNaN(time)?null:new Date(time+days*DAY);
}
export const showDate=(d:Date)=>d.toLocaleDateString("en-US",{weekday:"short",day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
export const editorialDates:[string,number][]=[
 ["Comfortable day to send the Spotify pitch (two weeks ahead)",-14],
 ["Apple Music Pitch, for full consideration (10 days ahead)",-10],
 ["Latest Spotify pitch for Release Radar (7 days ahead)",-7],
 ["Release day",0],
];
export const checklistDates:[string,number][]=[
 ["Settle master, artwork, credits and rights",-42],
 ["Deliver to your distributor",-28],
 ["Check Upcoming and send the editorial pitch",-21],
 ["Have the press kit and messages ready",-7],
 ["Test links and versions",0],
 ["Report errors and save notes",7],
];

export function checkLink(input:string):{ok:boolean;message:string;clean?:string}{
 const text=input.trim();
 const uri=text.match(/^spotify:(track|album|artist|playlist):([A-Za-z0-9]{22})$/);
 let kind=uri?.[1],id=uri?.[2];
 if(!uri){
  let url:URL;try{url=new URL(text)}catch{return {ok:false,message:"This is not a web address or a Spotify URI."}}
  if(url.hostname==="spotify.link")return {ok:false,message:"This is a shortened link. Open it, then copy the address of the track page."};
  if(url.hostname!=="open.spotify.com")return {ok:false,message:"This is not an open.spotify.com address."};
  const m=url.pathname.match(/^\/(?:intl-[a-z-]+\/)?(track|album|artist|playlist)\/([A-Za-z0-9]{22})\/?$/i);
  if(!m)return {ok:false,message:"No 22-character track, album, artist or playlist identifier was found."};
  kind=m[1].toLowerCase();id=m[2];
 }
 const clean="https://open.spotify.com/"+kind+"/"+id;
 return kind==="track"
  ?{ok:true,clean,message:"This is a track link. Open it once to confirm it is the version you mean."}
  :{ok:false,clean,message:"This opens "+(kind==="album"?"an album":kind==="artist"?"an artist profile":"a playlist")+", not a single track. Use the menu next to the song itself."};
}

export function checkIsrc(input:string):{ok:boolean;message:string}{
 const code=input.replace(/[\s-]/g,"").toUpperCase();
 if(code.length!==12)return {ok:false,message:"An ISRC has 12 characters without hyphens. This has "+code.length+"."};
 if(!/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(code))return {ok:false,message:"Expected two letters, three letters or digits, then seven digits."};
 return {ok:true,message:"The shape is right: "+[code.slice(0,2),code.slice(2,5),code.slice(5,7),code.slice(7)].join("-")+". Year of reference "+code.slice(5,7)+". This does not show who the code belongs to."};
}

export function splitTotal(shares:string[]){
 // Hundredths as integers, so 33.34 + 33.33 + 33.33 is exactly 100.
 const total=shares.reduce((sum,s)=>sum+Math.round((Number(s.replace(",","."))||0)*100),0)/100;
 const gap=Math.round((100-total)*100)/100;
 return {total,message:gap===0?"The shares add up to exactly 100%.":gap>0?gap+"% is still unassigned.":(-gap)+"% too much."};
}

export function comparePeriods(streams:number,listeners:number,before:number,beforeListeners:number){
 if([streams,listeners,before,beforeListeners].some(n=>!Number.isFinite(n)||n<0))return null;
 if(!listeners||!beforeListeners)return "Plays per listener is left blank when a period had no listeners.";
 if(listeners>streams||beforeListeners>before)return "Listeners cannot exceed streams for one song. Check that both figures use the same song, dates and country.";
 const move=(a:number,b:number)=>a===b?"stayed at "+b:(b>a?"rose":"fell")+" from "+a+" to "+b;
 const a=(before/beforeListeners).toFixed(1),b=(streams/listeners).toFixed(1);
 return "Listeners "+move(beforeListeners,listeners)+", streams "+move(before,streams)+", and plays per listener "+(a===b?"stayed at "+b:(Number(b)>Number(a)?"rose":"slipped")+" from "+a+" to "+b)+"."+(Math.min(listeners,beforeListeners)<36?" With this few listeners, one person can move the ratio a lot.":"");
}

export function checkPitch(text:string){
 const t=text.trim(),notes:string[]=[];
 if(t.length>1000)notes.push("It is longer than the 1,000 characters the Short pitch field accepts.");
 if(!/\b\d{1,2}:\d{2}\b/.test(t))notes.push("No time stamp. Point to a moment the curator can jump to, such as 1:40.");
 if(/open\.spotify\.com\/artist\//i.test(t))notes.push("The link opens your profile. Send the track link.");
 if(/\b[\d,.]+\s*[km]?\+?\s*(streams|plays|followers|monthly listeners)\b/i.test(t))notes.push("It quotes numbers. They say nothing about fit; leave them out unless asked.");
 if(/\b(unique|amazing|banger|huge|next big|mean the world|hard work)\b/i.test(t))notes.push("It has praise or feeling words. Replace one with something audible.");
 return notes;
}

export function checkBio(text:string){
 const t=text.trim(),notes:string[]=[];
 if(t.length>1500)notes.push("It is over the 1,500-character limit.");
 if(/\b(next week|this week|coming soon|upcoming|latest|brand new|out now|tomorrow)\b/i.test(t))notes.push("It has a phrase that will age badly. Name the release and its month instead.");
 const first=t.split(/(?<=[.!?])\s/)[0]||"";
 if(first.length>200)notes.push("The first sentence is long. Lead with one thing a listener can hear.");
 return notes;
}

export function checkCanvas(width:number,height:number,seconds:number|null){
 const notes:string[]=[];
 if(Math.abs(width/height-9/16)>0.005)notes.push("The shape is not 9:16 vertical.");
 if(height<720||height>1080)notes.push("Height should be between 720 and 1080 pixels.");
 if(seconds!==null&&(seconds<3||seconds>8.05))notes.push("A video Canvas should run from 3 to 8 seconds.");
 return notes;
}

// Published prices as the comparison guide cites them, checked on 28 December 2026.
export function priceRelease(curators:number,minutes:number){
 if(!Number.isInteger(curators)||curators<1||curators>500||!(minutes>0))return null;
 const usd=(n:number)=>"$"+Math.round(n).toLocaleString("en-US");
 return [
  "Groover: "+2*curators+" to "+4*curators+" Grooviz, about €"+2*curators+" to €"+4*curators+" before pack discounts (the higher figure if all are Top Curators).",
  "SubmitHub premium: "+curators+" to "+4*curators+" credits, roughly "+usd(curators*0.78)+" to "+usd(curators*4)+".",
  "Playlist Push: not priced per curator. Spotify campaigns start at $280.",
  "Writing to them yourself: no fee, about "+(curators*minutes/60).toFixed(1)+" hours of listening and writing.",
 ];
}

const sentence=(s:string)=>{const t=s.trim().replace(/[.!?]+$/,"");return t?t.charAt(0).toUpperCase()+t.slice(1)+".":""};
export function draftReply(accept:boolean,heard:string,rule:string,next:string){
 if(!heard.trim()||(!accept&&!rule.trim()))return "";
 return accept
  ?["Accepted.",sentence(heard),next.trim()?sentence(next):""].filter(Boolean).join(" ")
  :["Thank you for sending this.",sentence(heard),sentence(rule),next.trim()?sentence(next):""].filter(Boolean).join(" ");
}

export function scorePlaylist(invites:boolean,excluded:boolean,yes:number){
 if(!invites)return "Skip it. A public playlist without an invitation is not an open inbox.";
 if(excluded)return "Skip it. The owner's written rule excludes something in your song, whatever the score.";
 return "Score "+yes+" of 3. "+(yes===3?"Shortlist it, then test your riskiest passage against its calmest or wildest track.":yes===2?"Possible. Listen again at the point you could not answer yes to.":"Weak match. Your time is better spent on another list.");
}

export function buildDescription(moment:string,sound:string,exclude:string){
 if(!moment.trim()||!sound.trim())return {text:"",notes:[] as string[]};
 const text=[sentence(sound),sentence("For "+moment.trim().replace(/^for /i,"")),exclude.trim()?sentence("No "+exclude.trim().replace(/^no /i,"")):""].filter(Boolean).join(" ");
 const notes:string[]=[];
 if(/\b(followers?|streams?|placement|viral|best)\b/i.test(text))notes.push("Remove followers, streams, placement and ranking words.");
 if(/\b20\d\d\b|\b(summer|winter|spring|autumn)\b/i.test(text))notes.push("It has a year or season. Put a reminder to update it.");
 if(!exclude.trim())notes.push("Say what would not belong, if you would decline a track for it.");
 return {text,notes};
}

const flags:[RegExp,string][]=[
 [/guarant/i,"A guarantee. Nobody can promise what independent listeners will do."],
 [/\b\d[\d,.]*\s*[km]?\+?\s+(?:[a-z]+\s+){0,2}(streams|plays|listeners|followers|saves)\b/i,"A number of streams, plays or followers tied to the offer."],
 [/\b(only \d+|last chance|today only|slots? left|hurry|act now|limited time)\b/i,"Urgency. It discourages questions."],
 [/\b(100%|organic|spotify[- ]safe|real listeners)\b/i,"A safety label the seller gives themselves. Ask how you could check it."],
 [/\b(placement|placed|added to)\b/i,"Talk of placement. Ask whether a paid track can still be declined."],
 [/\b(password|login|log in to your)\b/i,"A request for account access. Do not share it."],
];
export const checkOffer=(text:string)=>flags.filter(([pattern])=>pattern.test(text)).map(([,note])=>note);

export const pressOrders={
 "Radio producer":["Title","Link","Running time","Pronunciation","Explicit lyrics","One line a presenter can read","Contact"],
 "Venue booker":["Title","Live video","Line-up and set length","Technical needs","Past shows","Contact"],
 "Writer":["Title","Link","Story detail","Short bio","Photos and credit","Release date","Contact"],
} as const;
export type Reader=keyof typeof pressOrders;
export function pressPage(reader:Reader,values:Record<string,string>){
 return pressOrders[reader].filter(k=>values[k]?.trim()).map(k=>k+": "+values[k].trim()).join("\n\n");
}

export function joinsAfterMove(tracks:string[],from:number,to:number){
 if(tracks.length<3||from<0||to<0||from>=tracks.length||to>=tracks.length||from===to)return [];
 const order=[...tracks],[moved]=order.splice(from,1);order.splice(to,0,moved);
 const join=(a?:string,b?:string)=>a&&b?a+" → "+b:null;
 const left=join(tracks[from-1],tracks[from+1]);
 return [join(order[to-1],moved),join(moved,order[to+1]),left&&left+" (where it used to be)"].filter((x):x is string=>!!x);
}

export function wrongArtist(branch:"elsewhere"|"stranger"|"split",v:{release:string;shown:string;ours:string;distributor:string}){
 const {release,shown,ours,distributor}=v;
 if(!release.trim()||!ours.trim())return "";
 const via=distributor.trim()?" It was delivered through "+distributor.trim()+".":"";
 if(branch==="stranger")return "A release that is not ours, "+release.trim()+", appears on our artist page, "+ours.trim()+". Please remove it from our page.";
 if(branch==="split")return "Our catalogue is split across two pages. "+release.trim()+" shows under "+(shown.trim()||"[other page]")+", but belongs under "+ours.trim()+". Both are the same act. Please move it."+via;
 return "Our release "+release.trim()+" is showing under "+(shown.trim()||"[wrong page]")+", which is not ours. Our page is "+ours.trim()+"."+via+" Please move the release to our page.";
}

export const sourceRows:[string,boolean][]=[
 ["Artist profile and catalog",true],["Listener's own playlists and library",true],["Listener's queue",true],
 ["Editorial and personalized editorial playlists",false],["Personalized playlists, autoplay and mixes",false],["Other listeners' playlists",false],
];
export function splitSources(counts:number[]){
 const sum=(active:boolean)=>sourceRows.reduce((n,row,i)=>n+(row[1]===active?Math.max(0,counts[i]||0):0),0);
 const active=sum(true),programmed=sum(false);
 return {active,programmed,total:active+programmed,share:active+programmed?Math.round(active/(active+programmed)*1000)/10:0};
}

export function compareCredits(approved:string,shown:string){
 const parse=(text:string)=>text.split("\n").map(line=>{const i=line.indexOf(":");return i<0?null:{role:line.slice(0,i).trim(),name:line.slice(i+1).trim()}}).filter((x):x is {role:string;name:string}=>!!x&&!!x.role&&!!x.name);
 const want=parse(approved),have=parse(shown),used=new Set<number>(),changes:string[]=[];
 const same=(a:string,b:string)=>a.toLowerCase()===b.toLowerCase();
 // Exact matches first, so one person's correct line is never taken as another's misspelling.
 const rest=want.filter(w=>{const i=have.findIndex((h,j)=>!used.has(j)&&same(h.role,w.role)&&h.name===w.name);if(i>=0)used.add(i);return i<0});
 for(const w of rest){
  const i=have.findIndex((h,j)=>!used.has(j)&&same(h.role,w.role));
  if(i>=0){used.add(i);changes.push(w.role+" should read “"+w.name+"” (currently “"+have[i].name+"”)")}
  else changes.push("Add "+w.role.toLowerCase()+": "+w.name);
 }
 have.forEach((h,j)=>{if(!used.has(j))changes.push("Check "+h.role.toLowerCase()+": "+h.name+" (shown, but not on the session sheet)")});
 return {ready:want.length>0,changes};
}
