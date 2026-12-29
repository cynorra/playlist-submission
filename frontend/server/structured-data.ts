import {origin} from "./canonical";
// JSON-LD for the pages that are not articles. Nothing is emitted until the public address is known.
export function siteSchema(){
 const base=origin();if(!base)return null;
 const organization={"@type":"Organization","@id":base+"/#organization",name:"Playlist Submission",url:base,logo:base+"/icon.svg",parentOrganization:{"@type":"Organization",name:"Cynora"}};
 return {"@context":"https://schema.org","@graph":[organization,{"@type":"WebSite","@id":base+"/#website",name:"Playlist Submission",url:base,inLanguage:"en",publisher:{"@id":organization["@id"]}}]};
}
export function guideListSchema(guides:{slug:string;title:string}[]){
 const base=origin();if(!base)return null;
 return {"@context":"https://schema.org","@type":"CollectionPage",name:"Playlist submission and release guides",url:base+"/guides",inLanguage:"en",mainEntity:{"@type":"ItemList",itemListElement:guides.map((g,i)=>({"@type":"ListItem",position:i+1,name:g.title,url:base+"/guides/"+g.slug}))}};
}
export const jsonLd=(data:object)=>({__html:JSON.stringify(data).replace(/</g,"\\u003c")});
