import {test,expect} from "@playwright/test";
import {checkCanvas,checkIsrc,checkLink,checkPitch,comparePeriods,splitTotal} from "../components/guide-tool-logic";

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
