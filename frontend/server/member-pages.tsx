// Renders member pages inside the Worker. Next.js rendering needs far more CPU than the free plan allows.
import {renderToStaticMarkup} from "react-dom/server";
import {CreatorView,ListingView,SmartLinkView,creatorMeta,listingMeta,smartLinkMeta,type Creator,type Listing,type SmartLink,type Meta} from "../components/member-views";
import {publicRead} from "./firebase/dispatch";

type Page={meta:Meta;main:string};
export const MEMBER_PAGE=/^\/(creator|listing|listen)(\/|$)/;

// null means there is no public page at this address. Other failures are thrown.
export async function memberPage(path:string):Promise<Page|null>{
 let m:RegExpExecArray|null;
 try{
  if((m=/^\/creator\/(\d+)$/.exec(path))){const p=await publicRead(["profiles",m[1]]) as Creator|null;return p&&{meta:creatorMeta(p,m[1]),main:renderToStaticMarkup(<CreatorView p={p}/>)}}
  if((m=/^\/listing\/(track|playlist)\/(\d+)$/.exec(path))){const i=await publicRead([m[1]+"s",m[2]]) as Listing|null;return i&&{meta:listingMeta(i,m[1],m[2]),main:renderToStaticMarkup(<ListingView i={i} p={{kind:m[1],id:m[2]}}/>)}}
  if((m=/^\/listen\/([a-z0-9-]{3,64})$/.exec(path))){const p=await publicRead(["public-links",m[1]]) as SmartLink|null;return p&&{meta:smartLinkMeta(p),main:renderToStaticMarkup(<SmartLinkView p={p}/>)}}
 }catch(e:any){if(e?.status!==404)throw e}
 return null;
}

const esc=(s:string)=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const SITE="Playlist Submission";
// The frame has no React on it, so the theme button gets a few lines of its own.
const THEME=`<script>document.querySelector(".theme-icon")?.addEventListener("click",function(){var t=document.documentElement.dataset.theme==="light"?"dark":"light";document.documentElement.dataset.theme=t;try{localStorage.setItem("pb-theme",t)}catch(e){}})</script>`;

export function fillShell(shell:string,{meta,main}:Page,publicUrl?:string){
 const base=publicUrl?.replace(/\/+$/,""),title=esc(meta.title+" | "+SITE),description=esc((meta.description||"").slice(0,300));
 const head="<title>"+title+"</title>"+(description?'<meta name="description" content="'+description+'"/>':"")
  +'<meta name="robots" content="'+(meta.index?"index":"noindex")+", "+(meta.follow?"follow":"nofollow")+'"/>'
  +(base&&meta.path?'<link rel="canonical" href="'+esc(base+meta.path)+'"/><meta property="og:url" content="'+esc(base+meta.path)+'"/>':"")
  +'<meta property="og:title" content="'+title+'"/>'+(description?'<meta property="og:description" content="'+description+'"/>':"")
  +'<meta property="og:site_name" content="'+SITE+'"/>'+(base?'<meta property="og:image" content="'+esc(base)+'/opengraph-image"/>':"");
 let first=true;
 // Drop Next's scripts (the first inline one only sets the theme) and its own head tags.
 const frame=shell.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,s=>{if(first&&s.includes("pb-theme")){first=false;return s}return ""})
  .replace(/<link\b[^>]*as="script"[^>]*>/g,"")
  .replace(/<title>[\s\S]*?<\/title>/g,"")
  .replace(/<meta\b[^>]*(?:name="(?:description|robots|twitter:[^"]*)"|property="og:[^"]*")[^>]*>/g,"");
 // Function replacements: member text may contain "$".
 return frame.replace("</head>",()=>head+"</head>").replace('<div id="pb-member"></div>',()=>main).replace("</body>",()=>THEME+"</body>");
}
