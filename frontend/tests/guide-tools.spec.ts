import {test,expect} from "@playwright/test";
import {buildDescription,checkOffer,compareCredits,joinsAfterMove,priceRelease,splitSources,checkCanvas,checkIsrc,checkLink,checkPitch,comparePeriods,splitTotal} from "../components/guide-tool-logic";
import {toolSlugs} from "../components/guide-tool-logic";
import {guides} from "../components/editorial";

const id="4uLU6hMCjMI75M1A2tKUQC";
test("guide tool rules",()=>{
 expect(checkLink("https://open.spotify.com/intl-tr/track/"+id+"?si=abc")).toMatchObject({ok:true,clean:"https://open.spotify.com/track/"+id});
 expect(checkLink("spotify:track:"+id).ok).toBe(true);
 expect(checkLink("https://open.spotify.com/album/"+id).message).toContain("an album");
 expect(checkLink("https://example.com/track/"+id).ok).toBe(false);
 expect(checkIsrc("us-s1z-99-00001").ok).toBe(true);
 expect(checkIsrc("US-S1Z-99-0001").ok).toBe(false);
 expect(splitTotal(["33.34","33.33","33,33"]).message).toContain("exactly 100%");
 expect(splitTotal(["60","30"]).message).toContain("10% is still unassigned");
 expect(comparePeriods(105,55,90,40)).toContain("Listeners rose from 40 to 55, streams rose from 90 to 105, and plays per listener slipped from 2.3 to 1.9.");
 expect(comparePeriods(1,5,1,1)).toContain("cannot exceed");
 expect(checkPitch("Brushed snare, second guitar at 1:40.")).toEqual([]);
 expect(checkPitch("My unique song has 5,000 streams")).toHaveLength(3);
 expect(checkCanvas(608,1080,8)).toEqual([]);
 expect(checkCanvas(1080,1920,12)).toHaveLength(2);
});

test("second set of guide tool rules",()=>{
 expect(priceRelease(20,15)![0]).toContain("40 to 80 Grooviz");
 expect(priceRelease(20,15)![3]).toContain("5.0 hours");
 expect(priceRelease(0,15)).toBeNull();
 expect(buildDescription("a slow breakfast","soft piano","sung words").text).toBe("Soft piano. For a slow breakfast. No sung words.");
 expect(checkOffer("50,000 guaranteed streams, only 3 slots left")).toHaveLength(3);
 expect(joinsAfterMove(["A","B","C","D"],1,3)).toEqual(["D → B","A → C (where it used to be)"]);
 expect(splitSources([10,10,0,60,10,10])).toEqual({active:20,programmed:80,total:100,share:20});
 expect(compareCredits("Producer: M. Sato\nWriter: A. Okafor\nWriter: B. Lee\nMix: Dana Ruiz","Writer: B. Lee\nWriter: A. Okafor\nMix: Dana Ruis").changes).toEqual(["Add producer: M. Sato","Mix should read “Dana Ruiz” (currently “Dana Ruis”)"]);
});

test("every guide has a tool that renders and fits a phone",async({page})=>{
 test.setTimeout(120000);
 await page.setViewportSize({width:320,height:800});
 for(const g of guides){
  await page.goto("/guides/"+g.slug);
  await expect(page.locator(".guide-tool h2"),g.slug).toHaveText(toolSlugs[g.slug as keyof typeof toolSlugs]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth),g.slug).toBeLessThanOrEqual(320);
 }
});

test("guide tools work on the page and fit a phone",async({page})=>{
 await page.setViewportSize({width:320,height:800});
 await page.goto("/guides/spotify-editorial-pitch");
 const tool=page.locator(".guide-tool");
 await tool.getByLabel("Release date").fill("2027-03-19");
 await expect(tool).toContainText("Fri, March 12, 2027");
 await page.goto("/guides/spotify-track-link");
 await tool.getByLabel("Paste the link").fill("https://open.spotify.com/track/"+id+"?si=abc");
 await expect(tool).toContainText("This is a track link.");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
