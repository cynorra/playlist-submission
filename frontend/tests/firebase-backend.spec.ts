import {verifyPlaylist} from "./verify-playlist";
import {test,expect,request,type APIRequestContext} from "@playwright/test";
import {initializeApp,getApps} from "firebase-admin/app";
import {getAuth} from "firebase-admin/auth";
const base="http://127.0.0.1:3000",password="A-Unique-Test-Password-593!";
const emulator=process.env.FIREBASE_AUTH_EMULATOR_HOST;
test.skip(!emulator||process.env.REQUIRE_VERIFIED_EMAIL==="1"||process.env.FIREBASE_PROJECT_ID!=="demo-playlistbridge","Isolated Firebase emulator only");
async function client(){
 const context=await request.newContext({baseURL:base,extraHTTPHeaders:{Origin:base}});
 let csrf=(await (await context.get("/api/session/")).json()).csrf;
 async function call(path:string,method="GET",data?:unknown){
  const result=await context.fetch("/api/"+path,{method,headers:{"X-CSRFToken":csrf,"Content-Type":"application/json"},...(data===undefined?{}:{data})});
  const body=result.status()===204?null:await result.json();if(body?.csrf)csrf=body.csrf;return {status:result.status(),body}
 }
 return {context,call}
}
async function account(c:Awaited<ReturnType<typeof client>>,name:string,curator=false){
 const r=await c.call("register/","POST",{username:name,email:name+"@example.test",password,curator});expect(r.status,JSON.stringify(r.body)).toBe(201);return r.body.user
}
test("Firebase ownership, private tracks, duplicate submission, messaging and moderation",async()=>{
 const c=await client(),a=await client(),outsider=await client(),guest=await client();
 const n=Date.now().toString(36);const cu=await account(c,"firebase_c_"+n,true),ar=await account(a,"firebase_a_"+n),ex=await account(outsider,"firebase_x_"+n);
 expect((await guest.call("stats/")).status).toBe(401);
 expect((await guest.context.post("/api/register/",{data:{username:"evil",email:"evil@example.test",password,curator:true}})).status()).toBe(403);
 expect((await c.context.post("/api/profile/",{headers:{Origin:"https://evil.example","X-CSRFToken":"bad"},data:{curator:true}})).status()).toBe(403);
 const pl=await c.call("playlists/","POST",{title:"Firebase collection "+n,genre:"Indie",spotify_url:"https://open.spotify.com/playlist/"+n.padEnd(22,"p"),accepting:true,verified:true,owner:ex.id});expect(pl.status,JSON.stringify(pl.body)).toBe(201);expect(pl.body.owner).toBe(cu.id);expect(pl.body.verified).toBe(false);
 const edit=await c.call("playlists/"+pl.body.id+"/","PATCH",{description:"Keep existing fields."});expect(edit.status).toBe(200);expect(edit.body.accepting).toBe(true);expect(edit.body.title).toBe(pl.body.title);
 const tr=await a.call("tracks/","POST",{title:"Private track "+n,genre:"Indie",spotify_url:"https://open.spotify.com/track/"+n.padEnd(22,"t"),discoverable:false});expect(tr.status).toBe(201);
 const pub=await a.call("tracks/"+tr.body.id+"/","PATCH",{discoverable:true});expect(pub.status).toBe(200);
 const editTrack=await a.call("tracks/"+tr.body.id+"/","PATCH",{title:"Updated track"});expect(editTrack.body.discoverable).toBe(true);
 await a.call("tracks/"+tr.body.id+"/","PATCH",{discoverable:false});
 expect((await guest.call("tracks/"+tr.body.id+"/")).status).toBe(404);
 expect((await outsider.call("tracks/"+tr.body.id+"/","PATCH",{title:"Hijack"})).status).toBe(404);
 expect((await outsider.call("playlists/"+pl.body.id+"/","PATCH",{title:"Hijack"})).status).toBe(404);
 expect((await outsider.call("messages/","POST",{recipient:cu.id,body:"Spam"})).status).toBe(403);
 expect((await a.call("submissions/send/","POST",{track:tr.body.id,playlist:pl.body.id})).status).toBe(400);
 await verifyPlaylist(await request.newContext(),pl.body.id);
 const s=await a.call("submissions/send/","POST",{track:tr.body.id,playlist:pl.body.id,pitch:"A pitch"});expect(s.status,JSON.stringify(s.body)).toBe(201);
 await verifyPlaylist(await request.newContext(),pl.body.id,false);
 expect((await a.call("submissions/send/","POST",{track:tr.body.id,playlist:pl.body.id})).status).toBe(400);
 expect((await a.call("submissions/"+s.body.id+"/review/","POST",{status:"accepted"})).status).toBe(403);
 expect((await outsider.call("submissions/"+s.body.id+"/review/","POST",{status:"accepted"})).status).toBe(404);
 expect((await c.call("submissions/"+s.body.id+"/review/","POST",{status:"accepted",feedback:"Great fit"})).status).toBe(200);
 expect((await c.call("submissions/"+s.body.id+"/review/","POST",{status:"declined"})).status).toBe(400);
 expect((await a.call("stats/")).body.sent_accepted).toBe(1);expect((await outsider.call("stats/")).body.sent_accepted).toBe(0);
 expect((await a.call("messages/","POST",{recipient:cu.id,body:"Thanks for listening."})).status).toBe(201);
 expect((await c.call("messages/")).body.results[0].body).toBe("Thanks for listening.");
 expect((await outsider.call("messages/")).body.count).toBe(0);
 expect((await a.call("contacts/")).body[0].id).toBe(cu.id);
 expect((await c.call("playlists/"+pl.body.id+"/verify/","POST",{evidence:"I own this playlist; please inspect the proof."})).status).toBe(201);
 expect((await c.call("moderation/?kind=verifications")).status).toBe(403);
 const auth=getAuth(getApps()[0]||initializeApp({projectId:"demo-playlistbridge"}));
 const admin=await auth.getUserByEmail("firebase_x_"+n+"@example.test");await auth.setCustomUserClaims(admin.uid,{admin:true});
 const queue=await outsider.call("moderation/?kind=verifications");expect(queue.status).toBe(200);const entry=queue.body.results.find((x:any)=>x.playlist===pl.body.id);expect(entry).toBeTruthy();
 expect((await outsider.call("moderation/","POST",{kind:"verifications",id:entry.id,decision:"approve"})).status).toBe(200);
 expect((await guest.call("playlists/"+pl.body.id+"/")).body.verified).toBe(true);
 const report=await a.call("report/","POST",{kind:"playlist",id:pl.body.id,reason:"Moderation test report"});expect(report.status).toBe(201);
 const reports=await outsider.call("moderation/?kind=reports");const rep=reports.body.results.find((x:any)=>x.target===pl.body.id);expect(rep).toBeTruthy();
 expect((await outsider.call("moderation/","POST",{kind:"reports",id:rep.id,decision:"hide"})).status).toBe(200);
 expect((await guest.call("playlists/"+pl.body.id+"/")).status).toBe(404);
 // Direct anonymous Firestore access must be denied.
 const denied=await guest.context.get("http://127.0.0.1:8085/v1/projects/demo-playlistbridge/databases/(default)/documents/profiles");expect([401,403]).toContain(denied.status());
 for(const x of [c,a,outsider,guest])await x.context.dispose();
});
test("Firebase email verification and reset using real emulator OOB codes",async()=>{
 const u=await client(),n="email_"+Date.now().toString(36);await account(u,n);
 const send=await u.call("account/verify/request/","POST",{});expect(send.status,JSON.stringify(send.body)).toBe(200);
 const oobs=()=>u.context.get("http://127.0.0.1:9099/emulator/v1/projects/demo-playlistbridge/oobCodes").then(r=>r.json());
 let codes=(await oobs()).oobCodes;const verify=codes.find((x:any)=>x.email===n+"@example.test"&&x.requestType==="VERIFY_EMAIL");expect(verify).toBeTruthy();
 expect((await u.call("account/verify/confirm/","POST",{token:verify.oobCode})).status).toBe(200);
 expect((await u.call("session/")).body.user.email_verified).toBe(true);
 expect((await u.call("account/forgot/","POST",{email:n+"@example.test"})).status).toBe(200);
 codes=(await oobs()).oobCodes;const reset=codes.find((x:any)=>x.email===n+"@example.test"&&x.requestType==="PASSWORD_RESET");expect(reset).toBeTruthy();
 const nextPassword="New-Unique-Password-582!";
 expect((await u.call("account/reset/","POST",{token:reset.oobCode,password:nextPassword})).status).toBe(200);
 expect((await u.call("login/","POST",{username:n,password})).status).toBe(400);
 expect((await u.call("login/","POST",{username:n,password:nextPassword})).status).toBe(200);
 expect((await u.call("account/delete/","POST",{password:nextPassword,confirmation:"DELETE"})).status).toBe(200);
 expect((await u.call("session/")).body.user).toBeNull();
 await u.context.dispose()
});
