import "server-only";
import {z} from "zod";
import {active,activeOwners,all,batchById,compactPage,data,eq,fail,firebase,get,keyRef,lock,lockFree,must,newId,numeric,owned,page,pageNumber,parse,publicListing,publicProfile,query,ref,SEARCH_CAP,size,sort,stamp,str,unlock,verified,visible,type Row} from "./core";
import {FieldValue} from "./rest";
const base=z.object({title:str(120,1),description:str(1500).default(""),genre:str(60,1),mood:str(60).default(""),language:str(60).default("")});
const playlist=base.extend({country:str(80).default(""),accepting:z.boolean().default(true)});
const track=base.extend({discoverable:z.boolean().default(false)});
export function canonical(raw:unknown,kind:string){
 const s=parse(str(500,1),raw);let u:URL;try{u=new URL(s)}catch{fail(400,"Enter a valid Spotify link.")}
 const m=u.pathname.match(new RegExp("^/"+kind+"/([A-Za-z0-9]{22})/?$"));
 if(u.protocol!=="https:"||u.hostname!=="open.spotify.com"||u.username||u.password||u.port||!m)fail(400,"Enter a valid Spotify "+kind+" link.");
 return "https://open.spotify.com/"+kind+"/"+m[1]
}
const slugKey=(kind:string,u:number,url:string)=>kind==="playlist"?"playlist:"+url:"track:"+u+":"+url;
const filtered=(r:Row,p:URLSearchParams,u:Row|null)=>{const q=(p.get("q")||"").trim().slice(0,120).toLowerCase();
 if(q&&![r.title,r.description,r.genre,r.owner_name].some(v=>String(v||"").toLowerCase().includes(q)))return false;
 for(const f of ["genre","mood","language","country"])if(p.get(f)&&String(r[f]||"").toLowerCase()!==p.get(f)!.trim().toLowerCase())return false;
 if(p.get("open")==="1"&&!(r.accepting&&r.verified)||p.get("verified")==="1"&&!r.verified)return false;
 if(p.get("match")==="1"&&u){const gs=String(u.genres||"").toLowerCase().split(",").map(g=>g.trim()).filter(Boolean);if(gs.length&&!gs.includes(r.genre.toLowerCase()))return false}return true
};
export async function directory(name:string,p:URLSearchParams,u:Row|null){
 const mine=p.get("mine")==="1";if(mine&&!u)return compactPage([],p);
 const q=mine?eq(name,"owner",u!.id):eq(name,"public",true);
 const filters=["q","genre","mood","language","country","open","verified","match"].some(k=>p.get(k));
 if(!filters){
  const result=await page(q,p);const rows=result.results as Row[];
  const visibleRows=mine?rows:await activeOwners(rows);
  return {...result,results:visibleRows.map(publicListing)};
 }
 // Firestore does not implement substring search. Bound fallback reads, disclose the search window.
 const rows=await data(sort(q).limit(SEARCH_CAP+1));const limited=rows.length>SEARCH_CAP;
 const safe=mine?rows.slice(0,SEARCH_CAP):await activeOwners(rows.slice(0,SEARCH_CAP));
 return compactPage(safe.filter(r=>filtered(r,p,u)).map(publicListing),p,limited)
}
export async function listingDetail(name:string,id:number,u:Row|null=null){
 const row=await must(name,id);
 if(row.owner!==u?.id&&!await visible(row))fail(404,"Not found.");return publicListing(row)
}
export async function createListing(name:string,body:Row,u:Row){
 verified(u);const kind=name==="playlists"?"playlist":"track",url=canonical(body.spotify_url,kind);
 const v=parse<Row>(kind==="playlist"?playlist:track,body) as Row;const id=newId();
 const row={id,owner:u.id,owner_name:u.username,kind,...v,spotify_url:url,created:stamp(),hidden:false,public:kind==="playlist"||v.discoverable===true, ...(kind==="playlist"?{verified:false}:{})};
 await firebase().db.runTransaction(async tx=>{const p=await active(tx,u);if(!(kind==="playlist"?p.curator:p.artist))fail(403,"Enable the relevant role in your profile.");const k=slugKey(kind,u.id,url);await lockFree(tx,k);lock(tx,k,id);tx.create(ref(name,id),row)});
 return publicListing(row)
}
export async function updateListing(name:string,id:number,body:Row,u:Row){
 verified(u);const kind=name==="playlists"?"playlist":"track";
 return firebase().db.runTransaction(async tx=>{await active(tx,u);const r=owned(await must(name,id,tx),u);
 if(body.spotify_url!==undefined&&canonical(body.spotify_url,kind)!==r.spotify_url)fail(400,"Create a new listing to change its Spotify link.");
 const v=Object.fromEntries(Object.entries(parse<Row>(kind==="playlist"?playlist.partial():track.partial(),body)).filter(([k])=>Object.hasOwn(body,k))) as Row;
 const next={...r,...v,public:!r.hidden&&(kind==="playlist"||(v.discoverable??r.discoverable))};
 tx.update(ref(name,id),{...v,public:next.public});return publicListing(next)})
}
export async function deleteListing(name:string,id:number,u:Row){
 const kind=name==="playlists"?"playlist":"track";
 await firebase().db.runTransaction(async tx=>{await active(tx,u);const r=owned(await must(name,id,tx),u);
 const open=await tx.get(eq("submissions",kind,id).where("status","==","pending").limit(1));if(!open.empty)fail(400,kind==="playlist"?"Accept or decline the pending submissions before deleting this playlist.":"Withdraw the pending submissions before deleting this track.");
 const extra=name==="playlists"?await tx.get(eq("verifications","playlist",id).where("status","==","pending").limit(1)):null;
 if(extra&&!extra.empty)fail(400,"Resolve the ownership verification before deleting this playlist.");
 tx.delete(ref(name,id));unlock(tx,slugKey(kind,u.id,r.spotify_url))});
 // Related favorites/reports are filtered on read; clean up after deletion via bounded bulk writer.
 await cleanupListing(name,id);
}
export async function cleanupListing(name:string,id:number){
 const {db}=firebase();const writer=db.bulkWriter();
 try{
 const kind=name==="playlists"?"playlist":"track";
 for(const d of (await eq("reports","kind",kind).where("target","==",id).get()).docs){const r=d.data();writer.delete(keyRef("report:"+r.reporter+":"+r.kind+":"+r.target)).catch(console.error);writer.delete(d.ref).catch(console.error)}
 if(kind==="playlist"){
  for(const d of (await eq("favorites","playlist",id).get()).docs)writer.delete(d.ref).catch(console.error);
  const collections=await query("collections").where("playlist_ids","array-contains",id).get();
  for(const d of collections.docs)writer.update(d.ref,{playlist_ids:FieldValue.arrayRemove(id)}).catch(console.error);
 }
 }finally{await writer.close()}
}
export async function favorite(id:number,body:Row,u:Row){
 const saved=parse(z.boolean(),body.saved??true),key=u.id+"_"+id;
 await firebase().db.runTransaction(async tx=>{await active(tx,u);if(saved){const r=await must("playlists",id,tx);const owner=await must("profiles",r.owner,tx);if(!r.public||!owner.active)fail(404,"Not found.");tx.set(ref("favorites",key),{user:u.id,playlist:id,created:stamp()})}else tx.delete(ref("favorites",key))});
 return {saved}
}
export async function favorites(u:Row){
 const rows=await data(sort(eq("favorites","user",u.id)).limit(100));const m=await batchById("playlists",rows.map(r=>r.playlist));
 return (await activeOwners(rows.map(r=>m.get(r.playlist)).filter((r):r is Row=>!!r&&r.public===true))).map(publicListing)
}
export async function creator(id:number){
 const u=await must("profiles",id);if(!u.active)fail(404,"Not found.");
 const result=await Promise.all(["playlists","tracks"].map(n=>data(sort(eq(n,"owner",id).where("public","==",true)).limit(24))));
 return {...publicProfile(u),playlists:result[0].map(publicListing),tracks:result[1].map(publicListing)}
}
export async function follow(id:number,body:Row,u:Row){
 if(id===u.id)fail(400,"Cannot follow yourself.");const following=parse(z.boolean(),body.following??true);
 await firebase().db.runTransaction(async tx=>{await active(tx,u);const t=await must("profiles",id,tx);if(!t.active)fail(404,"Not found.");if(following)tx.set(ref("follows",u.id+"_"+id),{user:u.id,target:id,created:stamp()});else tx.delete(ref("follows",u.id+"_"+id))});return {following}
}
export async function following(u:Row){const rows=await data(sort(eq("follows","user",u.id)).limit(100));const m=await batchById("profiles",rows.map(r=>r.target));return rows.filter(r=>m.get(r.target)?.active).map(r=>({target_id:r.target,target__username:m.get(r.target)!.username}))}
export async function indexable(){
 const paths:string[]=[];const owners=new Set<number>();
 for(const name of ["playlists","tracks"]){const rows=await activeOwners(await data(sort(eq(name,"public",true)).limit(1000)));const kind=name==="playlists"?"playlist":"track";
 if(rows.length)paths.push(kind==="playlist"?"/playlists":"/discovery");for(const r of rows){owners.add(r.owner);if(r.description.trim().length>=160)paths.push("/listing/"+kind+"/"+r.id)}}
 const m=await batchById("profiles",[...owners]);for(const [id,u] of m)if(u.active&&u.bio.trim().length>=160)paths.push("/creator/"+id);return {paths}
}
