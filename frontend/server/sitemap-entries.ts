import "server-only";
import {publicApi} from "./public-api";
import {publishedGuides} from "./guide-schedule";

// Shared by app/sitemap.ts (Node) and worker.ts (Cloudflare).
export async function sitemapEntries():Promise<{url:string;lastModified?:string}[]>{
 const base=process.env.PUBLIC_URL?.replace(/\/$/,"");if(!base)return [];
 const paths=["","/about","/contact","/editorial-policy","/privacy","/terms","/community","/guides","/edits","/rate"];
 const d=await publicApi<{paths:string[]}>(["indexable-content"],{paths:[]});
 // The directory pages are served as prebuilt shells (noindex while empty), so only member pages are added.
 const members=d.paths.filter(p=>p!=="/playlists"&&p!=="/discovery");
 return [...[...new Set([...paths,...members])].map(p=>({url:base+p})),...publishedGuides().map(g=>({url:base+"/guides/"+g.slug,...(g.published?{lastModified:g.published}:{})}))];
}
