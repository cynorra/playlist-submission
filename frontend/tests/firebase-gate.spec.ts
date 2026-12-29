import {test,expect,request} from "@playwright/test";
test.skip(process.env.REQUIRE_VERIFIED_EMAIL!=="1"||process.env.FIREBASE_PROJECT_ID!=="demo-playlistbridge","Verified-email emulator suite only");
test("production-style email gate blocks publishing until a real OOB verification",async()=>{
 const base="http://127.0.0.1:3000";
 const c=await request.newContext({baseURL:base,extraHTTPHeaders:{Origin:base}});
 let csrf=(await (await c.get("/api/session/")).json()).csrf;
 async function post(path:string,data:unknown){const res=await c.post("/api/"+path,{data,headers:{"X-CSRFToken":csrf}});const body=await res.json();if(body.csrf)csrf=body.csrf;return {status:res.status(),body}}
 const name="gate_"+Date.now().toString(36),email=name+"@example.test";
 expect((await post("register/",{username:name,email,password:"Unique-Gate-Password-932!",curator:true})).status).toBe(201);
 const payload={title:"Gate playlist",genre:"Indie",spotify_url:"https://open.spotify.com/playlist/"+name.replace("_","").padEnd(22,"g")};
 expect((await post("playlists/",payload)).status).toBe(403);
 const sent=(await (await c.get("http://127.0.0.1:9099/emulator/v1/projects/demo-playlistbridge/oobCodes")).json()).oobCodes;
 expect(sent.some((x:any)=>x.email===email&&x.requestType==="VERIFY_EMAIL"),"signup sends the verification email").toBeTruthy();
 expect((await post("account/verify/request/",{})).status).toBe(200);
 const codes=(await (await c.get("http://127.0.0.1:9099/emulator/v1/projects/demo-playlistbridge/oobCodes")).json()).oobCodes;
 const code=codes.find((x:any)=>x.email===email&&x.requestType==="VERIFY_EMAIL");
 expect(code).toBeTruthy();
 expect((await post("account/verify/confirm/",{token:code.oobCode})).status).toBe(200);
 expect((await post("playlists/",payload)).status).toBe(201);
 await c.dispose()
});
