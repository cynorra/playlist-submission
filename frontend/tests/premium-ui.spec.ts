import {test,expect} from "@playwright/test";
test("premium responsive layout, theme persistence, search and keyboard navigation",async({page})=>{
 await page.goto("/");
 await expect(page.getByRole("heading",{name:"Free playlist submission. Better connections."})).toBeVisible();
 const heroAsset=await page.request.get("/art/independent-sound.webp");expect(heroAsset.ok()).toBeTruthy();
 for(const width of [320,390,768,1024,1440]){
  await page.setViewportSize({width,height:900});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 }
 await page.getByRole("button",{name:"Light mode"}).click();await expect(page.locator("html")).toHaveAttribute("data-theme","light");
 await page.reload();await expect(page.locator("html")).toHaveAttribute("data-theme","light");
 await page.getByRole("textbox",{name:"Search playlists",exact:true}).fill("Independent");
 await page.getByRole("button",{name:"Search",exact:true}).click();
 await expect(page.getByRole("textbox",{name:"Search",exact:true})).toHaveValue("Independent");
 await page.getByRole("button",{name:"Clear filters"}).click();
 await expect(page.getByRole("textbox",{name:"Search",exact:true})).toHaveValue("");
 await page.setViewportSize({width:390,height:844});
 await page.getByRole("button",{name:"Toggle menu"}).click();await expect(page.getByRole("link",{name:"Artist Studio",exact:true})).toBeVisible();
 await page.keyboard.press("Escape");await expect(page.getByRole("link",{name:"Artist Studio",exact:true})).not.toBeVisible();
 await expect(page.getByRole("navigation",{name:"Mobile quick navigation"})).toBeVisible();
 await page.goto("/guides");await expect(page.getByRole("heading",{name:"Field notes for independent music"})).toBeVisible();
 await expect(page.locator("html")).toHaveAttribute("data-theme","light");
});
