// Renders every page that is the same for all visitors, once per release stage, into the Worker's assets.
// Run after the OpenNext build, with the same PUBLIC_URL and GUIDES_LAUNCH_DATE as the deployment.
import {spawn} from "node:child_process";
import {cpSync,mkdirSync,writeFileSync} from "node:fs";
import {dirname} from "node:path";

const PORT=3111,base="http://127.0.0.1:"+PORT,DAY=86_400_000;
const launchDate=process.env.GUIDES_LAUNCH_DATE||"";
const launch=/^\d{4}-\d{2}-\d{2}$/.test(launchDate)?Date.parse(launchDate+"T00:00:00Z"):NaN;
const fixed=["/","/about","/contact","/editorial-policy","/privacy","/terms","/community","/guides","/edits","/rate","/winners","/playlists","/discovery","/tools","/join","/login","/artist","/curator","/profile","/messages","/notifications","/saved","/collections","/smart-links","/moderation","/forgot-password","/reset-password","/verify-email","/member-shell"];

cpSync(".next/static",".next/standalone/.next/static",{recursive:true});
cpSync("public",".next/standalone/public",{recursive:true});

const sleep=ms=>new Promise(done=>setTimeout(done,ms));
async function render(stage){
 // Without a launch date there is a single stage: the first two guides.
 const env={...process.env,HOSTNAME:"127.0.0.1",PORT:String(PORT),PB_SNAPSHOT_NOW:Number.isNaN(launch)?"":String(launch+stage*DAY+1)};
 const server=spawn(process.execPath,[".next/standalone/server.js"],{env,stdio:"ignore"});
 try{
  for(let i=0;;i++){try{await fetch(base+"/about");break}catch{if(i>60)throw new Error("Snapshot server did not start.");await sleep(250)}}
  const index=await (await fetch(base+"/guides")).text();
  const guidePaths=[...new Set([...index.matchAll(/href="(\/guides\/[a-z0-9-]+)"/g)].map(m=>m[1]))];
  const expected=Number.isNaN(launch)?2:null;
  if(!guidePaths.length||expected&&guidePaths.length!==expected)throw new Error("Unexpected guide count in stage "+stage+": "+guidePaths.length);
  const done=[];
  for(const path of [...fixed,...guidePaths]){
   const res=await fetch(base+path,{redirect:"manual"});
   if(res.status!==200)throw new Error(path+" returned "+res.status+" in stage "+stage);
   const file=".open-next/assets/_s/"+stage+(path==="/"?"/index":path)+".html";
   mkdirSync(dirname(file),{recursive:true});writeFileSync(file,await res.text());done.push(path);
  }
  const missing=await fetch(base+"/no-such-page");
  if(missing.status!==404)throw new Error("The 404 page returned "+missing.status);
  writeFileSync(".open-next/assets/_s/"+stage+"/404.html",await missing.text());
  if(stage===0)for(const path of ["/icon.svg","/opengraph-image"]){
   const res=await fetch(base+path);if(!res.ok)throw new Error(path+" returned "+res.status);
   writeFileSync(".open-next/assets"+path,Buffer.from(await res.arrayBuffer()));
  }
  return {paths:done,guides:guidePaths.length};
 }finally{server.kill();await new Promise(done=>server.exitCode===null?server.once("exit",done):done())}
}

const stages=[];let previous=0;
for(let stage=0;stage<50;stage++){
 const result=await render(stage);
 if(result.guides<=previous)break;
 if(result.guides-previous>2)throw new Error("More than two guides would be published in one day.");
 previous=result.guides;stages.push(result.paths);
 console.log("Stage "+stage+": "+result.guides+" guides, "+result.paths.length+" pages");
 if(Number.isNaN(launch))break;
}
writeFileSync(".open-next/snapshot.json",JSON.stringify({stages}));
