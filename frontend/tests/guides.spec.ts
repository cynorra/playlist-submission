import {test,expect} from "@playwright/test";
import {guides} from "../components/editorial";
import {readFile} from "node:fs/promises";

test("worksheet downloads the reader's own notes and resets on reload",async({page})=>{
 await page.setViewportSize({width:320,height:800});
 await page.goto("/guides/spotify-streams-vs-listeners");
 const sheet=page.locator(".guide-sheet");
 await sheet.locator("summary").focus();
 await page.keyboard.press("Enter");
 const input=sheet.getByLabel("Recording and territory");
 const button=sheet.getByRole("button",{name:/Download my notes/});
 await expect(button).toBeDisabled();
 await input.fill("Piyano — İstanbul");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 const download=page.waitForEvent("download");
 await button.click();
 const file=await download;
 expect(file.suggestedFilename()).toBe("spotify-streams-vs-listeners-notes.txt");
 expect(await readFile(await file.path(),"utf8")).toContain("Recording and territory\nPiyano — İstanbul");
 await page.reload();
 await expect(input).toHaveValue("");
});

test("guides remain visible, keyboard accessible and responsive",async({page})=>{
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.goto("/");
 const link=page.locator('aside a[href="/guides"]').first();
 await link.focus();
 await page.keyboard.press("Enter");
 await expect(page).toHaveURL(/\/guides$/,{timeout:30000});
 await expect(page.locator(".guide-entry")).toHaveCount(guides.length);
 for(const width of [320,390,768,1024,1440]){
  await page.setViewportSize({width,height:850});
  await expect(page.locator('header a[href="/guides"]')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 }
 const last=page.locator(".guide-entry").last(),title=await last.locator("h3").innerText();
 await last.click();
 await expect(page.locator("h1")).toHaveText(title);
});

test("public sitemap, canonicals, structured data and internal links",async({request,page})=>{
 test.setTimeout(240000);
 const base=process.env.PUBLIC_URL?.replace(/\/+$/,"");
 test.skip(!base,"Set PUBLIC_URL at build and runtime");
 expect(await (await request.get("/robots.txt")).text()).toContain("Sitemap: "+base+"/sitemap.xml");
 expect(await (await request.get("/ads.txt")).text()).toContain("google.com, pub-");
 const xml=await (await request.get("/sitemap.xml")).text();
 const internal=new Set<string>(),titles=new Set<string>();
 for(const path of ["/","/about","/contact","/editorial-policy","/privacy","/terms","/community","/guides",...guides.map(g=>"/guides/"+g.slug)]){
  expect(xml,path).toContain("<loc>"+base+(path==="/"?"":path)+"</loc>");
  expect((await page.goto(path))?.status(),path).toBe(200);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href",path==="/"?new RegExp("^"+base+"/?$"):base+path);
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
  const title=await page.title();expect(titles.has(title),"duplicate title "+title).toBe(false);titles.add(title);
  await expect(page.locator("h1"),path).toHaveCount(1);
  for(const href of await page.locator('a[href^="/"]').evaluateAll(n=>n.map(a=>a.getAttribute("href")!)))internal.add(href.split(/[?#]/)[0]);
  if(path.startsWith("/guides/")){
   const guide=guides.find(g=>path==="/guides/"+g.slug)!;
   await expect(page.locator("article h1")).toHaveText(guide.title);
   const [data]=JSON.parse(await page.locator('script[type="application/ld+json"]').first().innerText());
   expect(data.headline).toBe(guide.title);
   expect(data.mainEntityOfPage).toBe(base+path);
   expect(data.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}$/);
   expect(data.wordCount,path).toBeGreaterThan(500);
   await expect(page.locator("article")).not.toContainText("{{worksheet}}");
   if(await page.locator(".guide-sheet").count()){
    const file=await request.get("/worksheets/"+guide.slug+".txt");
    expect(file.status(),path).toBe(200);
    expect(await page.locator(".guide-sheet label").count()).toBe((await file.text()).match(/^_+\r?$/gm)?.length);
   }
   await page.setViewportSize({width:320,height:800});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth),path).toBeLessThanOrEqual(320);
   await page.setViewportSize({width:1280,height:800});
  }
 }
 for(const href of internal)expect((await request.get(href)).status(),href).toBe(200);
 expect((await request.get("/guides/not-a-guide")).status()).toBe(404);
 await page.goto("/tools");
 await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
 await page.goto("/login");
 await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
});
