import "server-only";
import {z} from "zod";
import {active,activeOwners,batchById,data,eq,fail,firebase,get,lock,lockFree,must,newId,numeric,owned,page,parse,publicListing,query,ref,size,stamp,str,unlock,verified,visible,type Row} from "./core";
const collectionSchema=z.object({title:str(80,1),description:str(300).default("")});
const platforms:Record<string,string[]>={"Spotify":["open.spotify.com"],"Apple Music":["music.apple.com"],"YouTube Music":["music.youtube.com"],"SoundCloud":["soundcloud.com"],"Bandcamp":[],"Deezer":["www.deezer.com","deezer.com"],"Tidal":["tidal.com","listen.tidal.com"]};
export function platformLinks(raw:unknown){const links=parse(z.record(z.string(),str(500,1)),raw);if(!Object.keys(links).length||Object.keys(links).length>7)fail(400,"Add at least one supported platform link.");
 for(const [name,address] of Object.entries(links)){let u:URL;try{u=new URL(address)}catch{fail(400,"Invalid platform link.")}
 if(!Object.hasOwn(platforms,name)||u.protocol!=="https:"||u.username||u.password||u.port||/\s/.test(address)||!u.pathname.replaceAll("/","")||!(platforms[name].includes(u.hostname)||name==="Bandcamp"&&(u.hostname==="bandcamp.com"||u.hostname.endsWith(".bandcamp.com"))))fail(400,"Use a direct HTTPS link to "+name+".")}
 return links
}
const smartSchema=z.object({title:str(100,1),slug:str(64,3).regex(/^[a-z0-9-]+$/),description:str(400).default(""),published:z.boolean().default(false),links:z.record(z.string(),z.string())});
const k=(name:string,owner:number,row:Row)=>name==="collections"?"collection:"+owner+":"+String(row.title).toLowerCase():"slug:"+row.slug;
export function smartView(r:Row){const {id,slug,title,description,links,published,owner_name,created}=r;return {id,slug,title,description,links,published,owner_name,created}}
export async function collectionView(r:Row){const m=await batchById("playlists",r.playlist_ids||[]);const playlists=(await activeOwners((r.playlist_ids||[]).map((id:number)=>m.get(id)).filter((x:Row|undefined):x is Row=>!!x&&x.public))).map(publicListing);return {id:r.id,title:r.title,description:r.description,created:r.created,playlists}}
export async function libraryList(name:string,p:URLSearchParams,u:Row){const result=await page(eq(name,"owner",u.id),p);return {...result,results:await Promise.all((result.results as Row[]).map(r=>name==="collections"?collectionView(r):smartView(r)))}}
export async function libraryWrite(name:string,id:number|null,body:Row,u:Row){
 const smart=name==="smart_links";if(smart)verified(u);
 const row=await firebase().db.runTransaction(async tx=>{await active(tx,u);
 const old=id===null?null:owned(await must(name,id,tx),u);
 if(old?.hidden)fail(400,"This link is restricted. Contact support.");
 const values=parse<Row>(smart?(old?smartSchema.partial():smartSchema):(old?collectionSchema.partial():collectionSchema),body) as Row;
 if(old)for(const key of Object.keys(values))if(!Object.hasOwn(body,key))delete values[key];
 if(smart&&values.links!==undefined)values.links=platformLinks(values.links);
 const key=k(name,u.id,{...old,...values});await lockFree(tx,key,id??undefined);
 if(!old){const existing=await tx.get(eq(name,"owner",u.id).limit(smart?100:50));if(existing.size>=(smart?100:50))fail(400,"Limit reached.")}
 const n=id??newId();const next={...(old||{id:n,owner:u.id,owner_name:u.username,created:stamp(),...(smart?{hidden:false}:{playlist_ids:[]})}),...values};
 if(smart)next.public=!!next.published&&!next.hidden;
 if(old&&key!==k(name,u.id,old))unlock(tx,k(name,u.id,old));lock(tx,key,n);
 if(old)tx.set(ref(name,n),next);else tx.create(ref(name,n),next);return next});
 return smart?smartView(row):collectionView(row)
}
export async function libraryDetail(name:string,id:number,u:Row){const r=owned(await must(name,id),u);return name==="collections"?collectionView(r):smartView(r)}
export async function libraryDelete(name:string,id:number,u:Row){await firebase().db.runTransaction(async tx=>{await active(tx,u);const r=owned(await must(name,id,tx),u);tx.delete(ref(name,id));unlock(tx,k(name,u.id,r))})}
export async function membership(id:number,body:Row,u:Row){
 const pid=numeric(body.playlist),add=parse(z.boolean(),body.add??true);const row=await firebase().db.runTransaction(async tx=>{await active(tx,u);const c=owned(await must("collections",id,tx),u);const ids=new Set<number>(c.playlist_ids||[]);
 if(add){const p=await must("playlists",pid,tx),owner=await must("profiles",p.owner,tx);if(!p.public||!owner.active)fail(404,"Not found.");if(ids.size>=200&&!ids.has(pid))fail(400,"Playlist limit reached.");ids.add(pid)}else ids.delete(pid);
 const updated={...c,playlist_ids:[...ids]};tx.update(ref("collections",id),{playlist_ids:updated.playlist_ids});return updated});return collectionView(row)
}
export async function publicLink(slug:string){
 if(!/^[a-z0-9-]{3,64}$/.test(slug))fail(404,"Not found.");const d=await keyRefGet("slug:"+slug);if(!d)fail(404,"Not found.");
 const r=await get("smart_links",d.id);if(!r||r.slug!==slug||!await visible(r))fail(404,"Not found.");return smartView(r)
}
async function keyRefGet(k:string){const {keyRef}=await import("./core");return (await keyRef(k).get()).data()}
