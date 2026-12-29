import {test,expect} from "@playwright/test";
import {verifyPlaylist} from "./verify-playlist";
test("desktop and mobile navigation and theme",async({page})=>{
 await page.goto("/");await expect(page.getByRole("heading",{name:"Free playlist submission. Better connections."})).toBeVisible();
 await page.getByRole("button",{name:"Light mode"}).click();await expect(page.locator("html")).toHaveAttribute("data-theme","light");
 await page.getByRole("link",{name:"Explore playlists",exact:true}).last().click();await expect(page.getByRole("heading",{name:"Find your next playlist."})).toBeVisible();
 await page.setViewportSize({width:390,height:844});await page.getByRole("button",{name:"Toggle menu"}).click();await expect(page.getByRole("link",{name:"Artist Studio",exact:true})).toBeVisible();
 const width=await page.evaluate(()=>document.documentElement.scrollWidth);expect(width).toBeLessThanOrEqual(390);
});
test("curator creates playlist, artist submits, curator accepts",async({browser,request})=>{
 const unique=Date.now().toString(36);const c=await browser.newContext();const a=await browser.newContext();const curator=await c.newPage();const artist=await a.newPage();
 async function join(page:typeof curator,name:string,curates:boolean){
  await page.goto("/join");await page.getByLabel("Username").fill(name);await page.getByLabel("Email").fill(name+"@example.com");await page.getByLabel("Password").fill("Test-Strong-Pass-2946!");if(curates)await page.getByLabel("I also curate playlists").check();
  await page.getByRole("button",{name:"Create account"}).click();await expect(page.getByRole("heading",{name:"Find your next playlist."})).toBeVisible();
 }
 await join(curator,"curator_"+unique,true);await curator.goto("/curator");await curator.getByRole("button",{name:"Add playlist"}).click();await curator.getByLabel("Title",{exact:true}).fill("E2E Playlist "+unique);await curator.getByLabel("Spotify link").fill("https://open.spotify.com/playlist/"+unique.padEnd(22,"x"));await curator.getByLabel("Genre",{exact:true}).selectOption("Indie");await curator.getByRole("button",{name:"Publish playlist"}).click();await expect(curator.getByText("Listing created.")).toBeVisible();
 await verifyPlaylist(request,await curator.evaluate(async()=>(await (await fetch("/api/playlists/?mine=1")).json()).results[0].id));
 await join(artist,"artist_"+unique,false);await artist.goto("/artist");await artist.getByRole("button",{name:"Add track"}).click();await artist.getByLabel("Title",{exact:true}).fill("E2E Track "+unique);await artist.getByLabel("Spotify link").fill("https://open.spotify.com/track/"+unique.padEnd(22,"y"));await artist.getByLabel("Genre",{exact:true}).selectOption("Indie");await artist.getByRole("button",{name:"Publish track"}).click();await expect(artist.getByText("Listing created.")).toBeVisible();
 await artist.goto("/playlists");await artist.getByRole("textbox",{name:"Search"}).fill("E2E Playlist "+unique);await artist.getByRole("link",{name:"E2E Playlist "+unique,exact:true}).click();await artist.getByRole("button",{name:"Submit a track"}).click();await artist.getByLabel("Short pitch").fill("This track fits your sound.");await artist.getByRole("button",{name:"Send submission"}).click();await expect(artist.getByText("Track submitted.")).toBeVisible();
 await curator.goto("/curator");await curator.getByRole("button",{name:"Review",exact:true}).click();await curator.getByLabel("Decision").selectOption("accepted");await curator.getByLabel("Feedback").fill("Fits the playlist.");await curator.getByRole("button",{name:"Confirm decision"}).click();await expect(curator.getByText("Decision recorded.")).toBeVisible();
 await artist.goto("/artist");await expect(artist.getByText("Feedback: Fits the playlist.")).toBeVisible();
 await expect(artist.getByRole("heading",{name:"Submission overview"})).toBeVisible();
 await expect(artist.locator(".outcomes-key").getByText("Accepted",{exact:true})).toBeVisible();
 await expect(artist.locator(".outcomes-key").getByText("1",{exact:true})).toBeVisible();
 await c.close();await a.close();
});
