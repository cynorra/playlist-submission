import {test,expect} from "@playwright/test";
test("global command search and mobile genre rail",async({page})=>{
 // The genre rail appears once the directory has a listing, so publish one first.
 // Wait for the page's own session request: a parallel first request would replace the CSRF cookie.
 await page.goto("/",{waitUntil:"networkidle"});
 await page.evaluate(async()=>{const s=await (await fetch("/api/session/")).json();const name="rail_"+Date.now().toString(36);const post=async(path:string,data:unknown,csrf:string)=>{const r=await fetch("/api/"+path,{method:"POST",headers:{"Content-Type":"application/json","X-CSRFToken":csrf},body:JSON.stringify(data)});if(!r.ok)throw new Error(path+" "+r.status);return r.json()};const u=await post("register/",{username:name,email:name+"@example.test",password:"Unique-Rail-Password-932!",curator:true},s.csrf);await post("playlists/",{title:"Rail playlist",genre:"Indie",spotify_url:"https://open.spotify.com/playlist/"+name.replace("_","").padEnd(22,"r")},u.csrf);await post("logout/",{},u.csrf)});
 await page.context().clearCookies();
 await page.goto("/");
 await page.getByRole("button",{name:"Quick search",exact:true}).click();
 const dialog=page.getByRole("dialog",{name:"Quick search",exact:true});
 await expect(dialog).toBeVisible();
 await expect(page.getByRole("textbox",{name:"Quick search query"}).or(page.getByRole("combobox",{name:"Quick search query"}))).toBeFocused();
 await page.keyboard.press("Escape");await expect(dialog).not.toBeVisible();
 await page.keyboard.press("Control+k");await expect(dialog).toBeVisible();
 await page.getByLabel("Quick search query").fill("Indie");
 await expect(page.getByRole("option",{name:"Search playlists for “Indie”"})).toBeVisible();
 await page.keyboard.press("Enter");
 await expect(page.getByRole("textbox",{name:"Search",exact:true})).toHaveValue("Indie");
 await page.goto("/");await page.setViewportSize({width:390,height:844});
 const next=page.getByRole("button",{name:"Next genres"});
 await expect(next).toBeEnabled();await next.click();
 await expect(page.getByRole("button",{name:"Previous genres"})).toBeEnabled();
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.getByRole("button",{name:"Quick search",exact:true}).click();await expect(dialog).toBeVisible();
 await page.getByRole("button",{name:"Close quick search"}).click();await expect(dialog).not.toBeVisible();
});
