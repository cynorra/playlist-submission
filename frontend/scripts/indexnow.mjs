// Tells Bing and other IndexNow search engines about every address in the sitemap. Google does not use IndexNow.
// Run after a deployment and whenever new guides have gone live: node scripts/indexnow.mjs https://playlistsubmission.com
const base=(process.argv[2]||"").replace(/\/+$/,""),key="f1d1f75bbaff5c18f63525bceba93cc5";
if(!/^https:\/\/[a-z0-9.-]+$/.test(base)||base.endsWith(".workers.dev"))throw new Error("Give the real domain, for example https://playlistsubmission.com");
const sitemap=await (await fetch(base+"/sitemap.xml")).text();
const urlList=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
const res=await fetch("https://api.indexnow.org/indexnow",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({host:new URL(base).host,key,keyLocation:base+"/"+key+".txt",urlList})});
console.log("IndexNow",res.status,urlList.length+" addresses");
