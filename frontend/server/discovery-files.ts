import {publishedGuides} from "./guide-schedule";
const xml=(s:string)=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");

export function llmsTxt(base:string){
 return ["# Playlist Submission","",
  "> Free playlist submission for independent artists: send a track to a playlist curator who is open for submissions. No paid placements and no guaranteed streams. Operated by Cynora; not affiliated with Spotify.","",
  "## Guides","",...publishedGuides().map(g=>"- ["+g.title+"]("+base+"/guides/"+g.slug+"): "+g.summary),"",
  "## About","",
  "- [About]("+base+"/about): how the site works",
  "- [Editorial policy]("+base+"/editorial-policy): how guides are sourced and corrected",
  "- [Community rules]("+base+"/community): what artists and curators agree to",""].join("\n");
}
export function feedXml(base:string){
 const items=publishedGuides().slice().reverse().map(g=>"<item><title>"+xml(g.title)+"</title><link>"+base+"/guides/"+g.slug+"</link><guid>"+base+"/guides/"+g.slug+"</guid><description>"+xml(g.summary)+"</description>"+(g.published?"<pubDate>"+new Date(g.published+"T00:00:00Z").toUTCString()+"</pubDate>":"")+"</item>");
 return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Playlist Submission guides</title><link>'+base+'/guides</link><description>Guides for independent artists and playlist curators</description><language>en</language>'+items.join("")+"</channel></rss>";
}
