// Switches the trial to the real domain, once the domain is in the same Cloudflare account.
//   node scripts/go-live.mjs playlistsubmission.com 2027-01-05 [--dry-run]
// Edits wrangler.jsonc and adds the domain to Firebase Auth (needs `gcloud auth login`). Deploy afterwards.
import {readFileSync,writeFileSync} from "node:fs";
import {execSync} from "node:child_process";

const [domain,date,flag]=process.argv.slice(2);
if(!/^[a-z0-9-]+\.[a-z.]{2,}$/.test(domain||"")||!/^\d{4}-\d{2}-\d{2}$/.test(date||""))throw new Error("Usage: node scripts/go-live.mjs <domain> <YYYY-MM-DD> [--dry-run]");
const dry=flag==="--dry-run",file=new URL("../wrangler.jsonc",import.meta.url);
let config=readFileSync(file,"utf8");
function set(name,value){
 const pattern=new RegExp('("'+name+'":\\s*)"[^"]*"');
 if(!pattern.test(config))throw new Error(name+" is missing from wrangler.jsonc");
 config=config.replace(pattern,(_,key)=>key+'"'+value+'"');
}
set("PUBLIC_URL","https://"+domain);
set("PUBLIC_SUPPORT_EMAIL","support@"+domain);
// The AdSense account is the one already listed in public/ads.txt.
const publisher=readFileSync(new URL("../public/ads.txt",import.meta.url),"utf8").match(/pub-\d+/)[0];
if(!config.includes('"ADSENSE_CLIENT"'))config=config.replace('"PUBLIC_URL"','"ADSENSE_CLIENT": "",\n    "PUBLIC_URL"');
set("ADSENSE_CLIENT","ca-"+publisher);
// The launch date is set once: moving it would take published guides offline.
if(/"GUIDES_LAUNCH_DATE":\s*""/.test(config))set("GUIDES_LAUNCH_DATE",date);
if(!config.includes('"custom_domain"'))config=config.replace('"compatibility_date"',
 '"routes": [{ "pattern": "'+domain+'", "custom_domain": true }, { "pattern": "www.'+domain+'", "custom_domain": true }],\n  "workers_dev": false,\n  "compatibility_date"');
if(dry){console.log(config);process.exit(0)}
writeFileSync(file,config);

const project=config.match(/"FIREBASE_PROJECT_ID":\s*"([^"]+)"/)[1];
const token=execSync("gcloud auth print-access-token",{encoding:"utf8"}).trim();
const url="https://identitytoolkit.googleapis.com/admin/v2/projects/"+project+"/config";
const headers={Authorization:"Bearer "+token,"x-goog-user-project":project,"Content-Type":"application/json"};
const current=await fetch(url,{headers});
if(!current.ok)throw new Error("Firebase config read failed: "+current.status);
const domains=[...new Set([...(await current.json()).authorizedDomains,domain,"www."+domain])];
const saved=await fetch(url+"?updateMask=authorizedDomains",{method:"PATCH",headers,body:JSON.stringify({authorizedDomains:domains})});
if(!saved.ok)throw new Error("Firebase authorized domain update failed: "+saved.status);
console.log("Done. Next:\n 1. bash scripts/deploy-cloudflare.sh\n 2. Cloudflare > Email Routing: forward support@"+domain+"\n 3. Firebase > Authentication > Templates: action URL https://"+domain+"/auth-action\n 4. Search Console: verify the domain and submit /sitemap.xml\n 5. node scripts/indexnow.mjs https://"+domain);
