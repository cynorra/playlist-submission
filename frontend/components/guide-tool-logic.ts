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
