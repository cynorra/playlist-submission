import {test,expect,request} from "@playwright/test";
import {initializeApp,getApps} from "firebase-admin/app";
import {getAuth} from "firebase-admin/auth";
const base="http://127.0.0.1:3000",password="A-Unique-Test-Password-593!";
test.skip(!process.env.FIREBASE_AUTH_EMULATOR_HOST||process.env.REQUIRE_VERIFIED_EMAIL==="1"||process.env.FIREBASE_PROJECT_ID!=="demo-playlistbridge","Isolated Firebase emulator only");
async function member(name:string){
 const context=await request.newContext({baseURL:base,extraHTTPHeaders:{Origin:base}});
 let csrf=(await (await context.get("/api/session/")).json()).csrf;
 async function call(path:string,method="GET",data?:unknown){
  const result=await context.fetch("/api/"+path,{method,headers:{"X-CSRFToken":csrf,"Content-Type":"application/json"},...(data===undefined?{}:{data})});
  const body=result.status()===204?null:await result.json();if(body?.csrf)csrf=body.csrf;return {status:result.status(),body}
 }
 const r=await call("register/","POST",{username:name,email:name+"@example.test",password});expect(r.status,JSON.stringify(r.body)).toBe(201);
 return {call,id:r.body.user.id as number}
}
test("sharing points, invite reward and listen-then-rate",async({page})=>{
 test.setTimeout(150000);
 const n=Date.now().toString(36);
 const host=await member("edit_host_"+n),guest=await member("edit_guest_"+n);
 const auth=getAuth(getApps()[0]||initializeApp({projectId:"demo-playlistbridge"}));
 await auth.setCustomUserClaims((await auth.getUserByEmail("edit_host_"+n+"@example.test")).uid,{admin:true});
 const track=await host.call("tracks/","POST",{title:"Drift "+n,genre:"Phonk",spotify_url:"https://open.spotify.com/track/"+n.padEnd(22,"e"),discoverable:true});
 expect(track.status,JSON.stringify(track.body)).toBe(201);
 const pick={kind:"track",track:track.body.id,sound:"https://soundcloud.com/x/y",rights:true};
 expect((await host.call("edits/feature/","POST",{...pick,rights:false})).status).toBe(400);
 expect((await host.call("edits/feature/","POST",{...pick,sound:"https://evil.example/a"})).status).toBe(400);
 expect((await host.call("edits/feature/","POST",pick)).status).toBe(201);
 expect((await host.call("edits/feature/","POST",pick)).status).toBe(400);
 const spot=(await guest.call("edits/")).body.tracks.find((t:any)=>t.title==="Drift "+n);expect(spot.team).toBe(true);
 expect((await guest.call("edits/feature/","POST",{kind:"editor",link:"https://www.tiktok.com/@guest"})).status).toBe(400);

 const send=(video:string,extra:object={})=>guest.call("edits/submit/","POST",{feature:spot.id,url:video,disclosed:true,ref:host.id,...extra});
 const video=(i:number)=>"https://www.tiktok.com/@guest/video/"+(Date.now()*10+i);
 expect((await send("https://example.com/video/1")).status).toBe(400);
 expect((await send(video(0),{disclosed:false})).status).toBe(400);
 const first=video(1);expect((await send(first)).status).toBe(201);
 expect((await send(first+"?is_copy=1")).status).toBe(400);
 expect((await host.call("edits/submit/","POST",{feature:spot.id,url:video(2),disclosed:true})).status).toBe(400);
 expect((await guest.call("moderation/?kind=edits")).status).toBe(403);
 const approve=async()=>{const q=(await host.call("moderation/?kind=edits")).body.results.find((r:any)=>r.user===guest.id);expect((await host.call("moderation/","POST",{kind:"edits",id:q.id,decision:"approve"})).status).toBe(200)};
 await approve();
 expect((await guest.call("edits/mine/")).body.balance).toBe(10);
 expect((await host.call("edits/mine/")).body.balance).toBe(20);
 for(const i of [3,4]){expect((await send(video(i))).status).toBe(201);await approve()}
 expect((await host.call("edits/mine/")).body.balance).toBe(20);
 expect((await guest.call("edits/feature/","POST",{kind:"editor",link:"https://www.tiktok.com/@guest"})).status).toBe(201);
 expect((await guest.call("edits/mine/")).body.balance).toBe(0);

 expect((await guest.call("rate/")).body.queue.some((t:any)=>t.id===track.body.id)).toBe(true);
 const vote={track:track.body.id,liked:true};
 expect((await guest.call("rate/vote/","POST",vote)).status).toBe(400);
 expect((await guest.call("rate/start/","POST",{track:track.body.id})).status).toBe(200);
 expect((await guest.call("rate/vote/","POST",vote)).status).toBe(400);
 expect((await host.call("rate/start/","POST",{track:track.body.id})).status).toBe(404);
 await new Promise(r=>setTimeout(r,35500));
 expect((await guest.call("rate/vote/","POST",vote)).status).toBe(201);
 expect((await guest.call("rate/vote/","POST",vote)).status).toBe(400);
 expect((await guest.call("rate/")).body.queue.some((t:any)=>t.id===track.body.id)).toBe(false);
 expect((await host.call("rate/")).body.yours.find((t:any)=>t.id===track.body.id).likes).toBe(1);
 expect((await guest.call("edits/mine/")).body.balance).toBe(0);

 // Weekly contest: admin starts it, a member enters, the entry is approved and announced.
 const start={title:"Week "+n,spotify_url:"https://open.spotify.com/track/"+n.padEnd(22,"g"),sound:"https://soundcloud.com/x/y"};
 expect((await guest.call("edits/contest/","POST",start)).status).toBe(403);
 // A contest left open by an earlier run would block this one.
 const open=(await host.call("edits/")).body.contest;
 if(!open)expect((await host.call("edits/contest/","POST",start)).status).toBe(201);
 const contest=(await guest.call("edits/")).body.contest;
 expect((await host.call("edits/contest/","POST",start)).status).toBe(400);
 expect((await guest.call("edits/submit/","POST",{contest:contest.id,url:video(7),disclosed:true})).status).toBe(201);
 await approve();
 const entry=(await host.call("edits/entries/")).body.find((x:any)=>x.user_name==="edit_guest_"+n);
 expect((await guest.call("edits/entries/")).status).toBe(403);
 expect((await host.call("edits/announce/","POST",{contest:contest.id,posts:[entry.id,entry.id]})).status).toBe(400);
 expect((await host.call("edits/announce/","POST",{contest:contest.id,posts:[entry.id]})).status).toBe(200);
 expect((await guest.call("winners/?latest=1")).body.contests[0].winners[0].user).toBe(guest.id);
 expect((await guest.call("winners/?editor="+guest.id)).body.editor.videos.length).toBeGreaterThan(0);
 expect((await guest.call("edits/submit/","POST",{contest:contest.id,url:video(8),disclosed:true})).status).toBe(400);
 await page.goto(base+"/");await expect(page.getByRole("heading",{name:"This week’s winning edits"})).toBeVisible();
 await page.goto(base+"/winners?editor="+guest.id);await expect(page.getByRole("heading",{name:"edit_guest_"+n})).toBeVisible();

 // Screen rule: coming back early discards the attempt, staying away long enough asks the question.
 const second=await host.call("tracks/","POST",{title:"Night "+n,genre:"Phonk",spotify_url:"https://open.spotify.com/track/"+n.padEnd(22,"f"),discoverable:true});
 expect(second.status).toBe(201);
 await page.clock.install();
 await page.goto(base+"/login");await page.getByLabel("Username").fill("edit_guest_"+n);await page.getByLabel("Password").fill(password);
 await page.getByRole("button",{name:"Sign in"}).click();await page.waitForURL("**/playlists");
 await page.context().route("https://open.spotify.com/**",r=>r.fulfill({body:"spotify"}));
 // The winner can download a story-sized share card.
 await page.goto(base+"/winners?editor="+guest.id);
 const download=page.waitForEvent("download");await page.getByRole("button",{name:"Get share card"}).first().click();
 await (await download).saveAs(test.info().outputPath("share-card.png"));
 if(process.env.PB_CARD_COPY)await (await download).saveAs(process.env.PB_CARD_COPY);
 await page.goto(base+"/rate");await expect(page.getByRole("heading",{name:"Night "+n})).toBeVisible();
 const away=async(seconds:number)=>{
  const popup=page.waitForEvent("popup");await page.getByRole("link",{name:"Listen on Spotify"}).click();const tab=await popup;
  await expect(page.getByRole("status").filter({hasText:"stay there"})).toBeVisible();
  await page.evaluate(()=>{Object.defineProperty(document,"visibilityState",{configurable:true,get:()=>"hidden"});window.dispatchEvent(new Event("blur"))});
  await page.clock.fastForward(seconds*1000);
  await page.evaluate(()=>{Object.defineProperty(document,"visibilityState",{configurable:true,get:()=>"visible"});document.hasFocus=()=>true;window.dispatchEvent(new Event("focus"))});
  await tab.close();
 };
 await away(10);await expect(page.getByText("You came back too soon.")).toBeVisible();
 await expect(page.getByRole("button",{name:"I liked it"})).toHaveCount(0);
 await away(36);await expect(page.getByRole("button",{name:"I liked it"})).toBeVisible();
 await page.context().clearCookies();

 const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto(base+"/edits");await expect(page.getByRole("heading",{name:"Drift "+n})).toBeVisible();
 await expect(page.getByRole("link",{name:"Join free to earn points"})).toBeVisible();
 await page.goto(base+"/rate");await expect(page.getByRole("heading",{name:"Listen, then say what you think."})).toBeVisible();
 await page.setViewportSize({width:360,height:740});
 for(const path of ["/edits","/rate","/winners"]){await page.goto(base+path);await page.waitForLoadState("networkidle");expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path).toBe(true)}
 expect(errors).toEqual([]);
 expect((await guest.call("account/delete/","POST",{password,confirmation:"DELETE"})).status).toBe(200);
 expect((await host.call("winners/")).body.contests.some((c:any)=>c.winners.some((w:any)=>w.user===guest.id))).toBe(false);
});
