import {test,expect,type Page,type Browser} from "@playwright/test";
import {verifyPlaylist} from "./verify-playlist";
// Walks every member feature through the real screens. Needs the Firebase emulators (demo project).
test.skip(process.env.FIREBASE_PROJECT_ID!=="demo-playlistbridge","Emulator suite only");
test.setTimeout(300000);
const id=Date.now().toString(36),password="Test-Strong-Pass-2946!";
const emulator="http://127.0.0.1:9099",owner={Authorization:"Bearer owner"};
const link=(kind:string,tag:string)=>"https://open.spotify.com/"+kind+"/"+(tag+id).padEnd(22,"z").slice(0,22);
const problems:string[]=[];

async function member(browser:Browser,name:string,curator=false){
 const context=await browser.newContext({acceptDownloads:true});const page=await context.newPage();
 page.on("pageerror",e=>problems.push(name+": "+e.message));
 page.on("response",r=>{if(r.url().includes("/api/")&&r.status()>=500)problems.push(name+": "+r.status()+" "+r.url())});
 page.on("dialog",d=>d.accept());
 await page.goto("/join");await page.getByLabel("Username").fill(name);await page.getByLabel("Email").fill(name+"@example.com");await page.getByLabel("Password").fill(password);
 if(curator)await page.getByLabel("I also curate playlists").check();
 await page.getByRole("button",{name:"Create account"}).click();await expect(page.getByRole("heading",{name:"Find your next playlist."})).toBeVisible();
 return page;
}
const call=(page:Page,path:string,method="GET",body?:unknown)=>page.evaluate(async([path,method,body])=>{
 const s=await (await fetch("/api/session/")).json();
 const r=await fetch("/api/"+path,{method:method as string,headers:{"Content-Type":"application/json","X-CSRFToken":s.csrf},...(body?{body:JSON.stringify(body)}:{})});
 return {status:r.status,body:r.status===204?null:await r.json()};
},[path,method,body] as const);
async function listing(page:Page,studio:"curator"|"artist",title:string,tag:string){
 const kind=studio==="curator"?"playlist":"track";
 await page.goto("/"+studio);await page.getByRole("button",{name:"Add "+kind}).click();
 await page.getByLabel("Title",{exact:true}).fill(title);await page.getByLabel("Spotify link").fill(link(kind,tag));await page.getByLabel("Genre",{exact:true}).selectOption("Indie");
 await page.getByRole("button",{name:"Publish "+kind}).click();await expect(page.getByText("Listing created.").first()).toBeVisible();
}
const openPlaylist=async(page:Page,title:string)=>{await page.goto("/playlists");await page.getByRole("textbox",{name:"Search",exact:true}).fill(title);await page.getByRole("button",{name:"View "+title}).click()};
const pitch=async(page:Page,title:string,text:string)=>{await openPlaylist(page,title);await page.getByRole("button",{name:"Submit a track"}).click();await page.getByLabel("Short pitch").fill(text);await page.getByRole("button",{name:"Send submission"}).click()};

test("every member feature works from the screens",async({browser,request})=>{
 const curator=await member(browser,"cur_"+id,true),artist=await member(browser,"art_"+id),list="Flow List "+id,track="Flow Track "+id;
 const step=async(name:string,run:()=>Promise<void>)=>{await test.step(name,run);console.log("ok  "+name)};

 await step("create playlist and track",async()=>{await listing(curator,"curator",list,"pl");await listing(artist,"artist",track,"tr")});
 await step("edit playlist",async()=>{await curator.goto("/curator");await curator.getByRole("button",{name:"Edit",exact:true}).first().click();await curator.getByLabel("Mood").fill("calm");await curator.getByRole("button",{name:"Save changes"}).click();await expect(curator.getByText("Changes saved.").first()).toBeVisible()});
 const admin=await member(browser,"adm_"+id);
 await step("no pitching before ownership is verified",async()=>{
  await openPlaylist(artist,list);await expect(artist.getByText("Submissions open once the owner of this playlist is verified.")).toBeVisible();await expect(artist.getByRole("button",{name:"Submit a track"})).toHaveCount(0);
 });
 await step("curator asks for ownership verification",async()=>{
  await curator.goto("/curator");await curator.getByRole("button",{name:"Verify",exact:true}).click();await curator.getByRole("dialog").locator("textarea").fill("I own this list; see its description.");await curator.getByRole("dialog").locator("form button").last().click();await expect(curator.getByRole("dialog")).not.toBeVisible();
 });
 await step("moderator approves ownership",async()=>{
  await admin.goto("/moderation");await expect(admin.getByText("Administrator access required.").first()).toBeVisible();
  const found=await (await request.post(emulator+"/identitytoolkit.googleapis.com/v1/projects/demo-playlistbridge/accounts:lookup",{headers:owner,data:{email:["adm_"+id+"@example.com"]}})).json();
  await request.post(emulator+"/identitytoolkit.googleapis.com/v1/projects/demo-playlistbridge/accounts:update",{headers:owner,data:{localId:found.users[0].localId,customAttributes:JSON.stringify({admin:true})}});
  await admin.goto("/login");await admin.context().clearCookies();await admin.goto("/login");await admin.getByLabel("Username").fill("adm_"+id);
  if(await admin.getByLabel("Email").count())await admin.getByLabel("Email").fill("adm_"+id+"@example.com");
  await admin.getByLabel("Password").fill(password);await admin.getByRole("button",{name:"Sign in",exact:true}).last().click();await expect(admin.getByRole("heading",{name:"Find your next playlist."})).toBeVisible();
  await admin.goto("/moderation");await admin.getByRole("button",{name:"Approve"}).first().click();await expect(admin.getByText("Decision saved.").first()).toBeVisible();
 });
 await step("pitch, withdraw, send again",async()=>{
  await pitch(artist,list,"First try");await expect(artist.getByText("Track submitted.").first()).toBeVisible();
  await artist.goto("/artist");await artist.getByRole("button",{name:"Withdraw"}).click();await artist.getByRole("button",{name:"Confirm decision"}).click();await expect(artist.getByText("Decision recorded.").first()).toBeVisible();
  await pitch(artist,list,"Second try");await expect(artist.getByText("Track submitted.").first()).toBeVisible();
 });
 await step("a second copy of the pitch is refused with a clear reason",async()=>{await pitch(artist,list,"Again");await expect(artist.getByText("You have already sent this track to this playlist.").first()).toBeVisible()});
 await step("a listing with a pending pitch cannot be deleted",async()=>{
  await curator.goto("/curator");await curator.getByRole("button",{name:"Delete",exact:true}).first().click();await curator.getByRole("dialog").getByRole("button",{name:/delete/i}).click();
  await expect(curator.getByText("Accept or decline the pending submissions before deleting this playlist.").first()).toBeVisible();
 });
 await step("curator declines, artist reads it and is notified",async()=>{
  await curator.goto("/curator");await curator.getByRole("button",{name:"Review",exact:true}).click();await curator.getByLabel("Decision").selectOption("declined");await curator.getByLabel("Feedback").fill("Too loud for this list.");await curator.getByRole("button",{name:"Confirm decision"}).click();await expect(curator.getByText("Decision recorded.").first()).toBeVisible();
  await artist.goto("/artist");await expect(artist.getByText("Feedback: Too loud for this list.").first()).toBeVisible();
  await artist.goto("/notifications");await expect(artist.getByText("Submission declined: "+track).first()).toBeVisible();await artist.getByRole("button",{name:"Mark all read"}).click();await expect(artist.getByText("Marked as read.").first()).toBeVisible();
 });
 await step("message the curator",async()=>{
  await artist.goto("/messages");await artist.getByRole("button",{name:"New message"}).click();await artist.getByLabel("Recipient").selectOption({label:"cur_"+id});await artist.getByRole("dialog").locator("textarea").fill("Thank you for listening.");await artist.getByRole("button",{name:"Send message"}).click();await expect(artist.getByText("Message sent.").first()).toBeVisible();
  await curator.goto("/messages");await expect(curator.getByText("Thank you for listening.").first()).toBeVisible();
 });
 await step("save a playlist and put it in a collection",async()=>{
  await artist.goto("/playlists");await artist.getByRole("textbox",{name:"Search",exact:true}).fill(list);await artist.getByRole("button",{name:"Save playlist"}).first().click();await expect(artist.getByText("Saved list updated.").first()).toBeVisible();
  await artist.goto("/saved");await expect(artist.getByRole("button",{name:"View "+list})).toBeVisible();
  await artist.goto("/collections");await artist.getByRole("button",{name:"New collection"}).click();await artist.getByLabel("Title").fill("Autumn targets");await artist.getByRole("button",{name:"Save",exact:true}).click();await expect(artist.getByText("Saved successfully.").first()).toBeVisible();
  await artist.getByLabel("Add saved playlist to Autumn targets").selectOption({label:list});await artist.getByRole("button",{name:"Add playlist"}).click();await expect(artist.getByText("Playlist added.").first()).toBeVisible();
  await artist.getByRole("button",{name:"Remove "+list}).click();await expect(artist.getByText("Playlist removed.").first()).toBeVisible();
  await artist.getByRole("button",{name:"Delete",exact:true}).click();await expect(artist.getByText("Collection deleted.").first()).toBeVisible();
 });
 await step("follow the curator from the listing",async()=>{await openPlaylist(artist,list);await artist.getByRole("dialog").getByRole("button",{name:"by cur_"+id}).click();await artist.getByRole("button",{name:"Follow",exact:true}).click();await expect(artist.getByText("Following creator.").first()).toBeVisible()});
 await step("profile, smart link, public page and press kit",async()=>{
  await artist.goto("/profile");await artist.getByLabel("Display name").fill("Flow Artist");await artist.getByLabel("Bio").fill("Writes quiet songs.");await artist.getByRole("button",{name:/save/i}).first().click();await expect(artist.getByText("Profile updated.").first()).toBeVisible();
  await artist.goto("/smart-links");await artist.getByRole("button",{name:"New smart link"}).click();await artist.getByLabel("Title").fill("My single");await artist.getByLabel("Link URL slug").fill("single-"+id);await artist.getByLabel("Spotify",{exact:true}).fill(link("track","sm"));await artist.getByLabel("Publish link").check();await artist.getByRole("button",{name:"Save",exact:true}).click();await expect(artist.getByText("Saved successfully.").first()).toBeVisible();
  const download=artist.waitForEvent("download");await artist.getByRole("button",{name:"Download press kit"}).click();expect((await download).suggestedFilename()).toBe("artist-press-kit.html");
  const response=await artist.goto("/listen/single-"+id);expect(response!.status()).toBe(200);await expect(artist.getByRole("heading",{name:"My single"})).toBeVisible();
 });
 await step("tools page",async()=>{
  await artist.goto("/tools");await artist.getByLabel("Artist name").fill("Nell");await artist.getByLabel("Genre").fill("folk");await artist.getByLabel("Location").fill("Izmir");await artist.getByLabel("Creative focus").fill("small rooms");await artist.getByLabel("Release information").fill("A single is out.");await artist.getByRole("button",{name:"Build bio"}).click();await expect(artist.getByText("Nell is an independent folk artist based in Izmir.",{exact:false}).first()).toBeVisible();
 });
 await step("report a listing, moderator hides it",async()=>{
  await openPlaylist(artist,list);await artist.getByRole("button",{name:"Report listing"}).click();await artist.getByLabel("Reason").fill("Test report.");await artist.getByRole("button",{name:"Submit report"}).click();await expect(artist.getByText("Report received.").first()).toBeVisible();
  await admin.goto("/moderation");await admin.getByRole("button",{name:"Reports"}).click();await admin.getByRole("button",{name:"Hide"}).first().click();await expect(admin.getByText("Decision saved.")).toBeVisible();
 });
 await step("simultaneous duplicate pitches create only one",async()=>{
  await listing(curator,"curator","Race List "+id,"rc");
  const found=(await call(artist,"playlists/?q="+encodeURIComponent("Race List "+id))).body.results[0];await verifyPlaylist(request,found.id);const mine=(await call(artist,"tracks/?mine=1")).body.results[0];
  const statuses=await artist.evaluate(async([track,playlist])=>{const s=await (await fetch("/api/session/")).json();const send=()=>fetch("/api/submissions/send/",{method:"POST",headers:{"Content-Type":"application/json","X-CSRFToken":s.csrf},body:JSON.stringify({track,playlist})}).then(r=>r.status);return Promise.all([send(),send(),send(),send()])},[mine.id,found.id]);
  expect(statuses.filter(x=>x===201).length,"statuses "+statuses).toBe(1);
 });
 await step("closed submissions no longer block deleting",async()=>{
  const inbox=(await call(curator,"submissions/?role=curator&status=pending")).body.results;for(const s of inbox)expect((await call(curator,"submissions/"+s.id+"/review/","POST",{status:"accepted"})).status).toBe(200);
  const mine=(await call(curator,"playlists/?mine=1")).body.results.find((x:any)=>x.title==="Race List "+id);expect((await call(curator,"playlists/"+mine.id+"/","DELETE")).status).toBe(204);
  await artist.goto("/artist");await expect(artist.getByText("To Race List "+id).first()).toBeVisible();
 });
 await step("daily pitch limit",async()=>{
  const mine=(await call(artist,"tracks/?mine=1")).body.results[0];let limited=0;
  for(let i=0;i<22&&!limited;i++){const s=(await call(artist,"submissions/send/","POST",{track:mine.id,playlist:999999+i})).status;if(s===429)limited=i}
  expect(limited).toBeGreaterThan(5);
 });
 await step("export account data",async()=>{await artist.goto("/profile");await artist.getByRole("button",{name:"Export",exact:true}).click();await artist.getByLabel("Current password").fill(password);const download=artist.waitForEvent("download");await artist.getByRole("button",{name:"Download JSON"}).click();await download});
 await step("forgotten password, from the email link",async()=>{
  const visitor=await (await browser.newContext()).newPage();await visitor.goto("/forgot-password");await visitor.getByLabel("Email").fill("art_"+id+"@example.com");await visitor.getByRole("button",{name:"Send recovery link"}).click();await expect(visitor.getByRole("status")).toBeVisible();
  const codes=(await (await request.get(emulator+"/emulator/v1/projects/demo-playlistbridge/oobCodes")).json()).oobCodes;const code=codes.filter((c:any)=>c.email==="art_"+id+"@example.com"&&c.requestType==="PASSWORD_RESET").pop();
  await visitor.goto("/auth-action?mode=resetPassword&oobCode="+code.oobCode);await visitor.getByLabel("New password").fill("Another-Strong-Pass-771!");await visitor.getByRole("button",{name:"Change password"}).click();await expect(visitor.getByRole("status")).toBeVisible();
 });
 await step("delete the account",async()=>{
  await artist.context().clearCookies();await artist.goto("/login");await artist.getByLabel("Username").fill("art_"+id);
  if(await artist.getByLabel("Email").count())await artist.getByLabel("Email").fill("art_"+id+"@example.com");
  await artist.getByLabel("Password").fill("Another-Strong-Pass-771!");await artist.getByRole("button",{name:"Sign in",exact:true}).last().click();await expect(artist.getByRole("heading",{name:"Find your next playlist."})).toBeVisible();
  await artist.goto("/profile");await artist.getByRole("button",{name:"Delete",exact:true}).click();await artist.getByLabel("Current password").fill("Another-Strong-Pass-771!");await artist.getByLabel("Type DELETE to confirm").fill("DELETE");await artist.getByRole("button",{name:"Delete permanently"}).click();await expect(artist).toHaveURL(/\/$/);
 });
 expect(problems).toEqual([]);
});
