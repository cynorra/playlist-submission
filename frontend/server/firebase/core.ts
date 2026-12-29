import "server-only";
import {connect,type Backend,type Query,type Transaction} from "./rest";
import {createHash,randomBytes,timingSafeEqual} from "node:crypto";
import {z} from "zod";
export type Row=Record<string,any>;
export const PAGE=24,SEARCH_CAP=500;
export const stamp=()=>new Date().toISOString();
export const hash=(s:string)=>createHash("sha256").update(s).digest("hex");
export const newId=()=>randomBytes(6).readUIntBE(0,6)||1;
export class ApiError extends Error {constructor(public status:number,message:string){super(message)}}
export function fail(status:number,msg:string):never{throw new ApiError(status,msg)}
let backend:(Backend&{projectId:string;emulator:boolean})|undefined;
export function firebase(){
 if(backend)return backend;
 const projectId=process.env.FIREBASE_PROJECT_ID;
 if(!projectId)fail(503,"Firebase is not configured. Contact the site operator.");
 const emulator=!!(process.env.FIREBASE_AUTH_EMULATOR_HOST||process.env.FIRESTORE_EMULATOR_HOST);
 if(emulator&&(!process.env.FIREBASE_AUTH_EMULATOR_HOST||!process.env.FIRESTORE_EMULATOR_HOST||process.env.PB_ALLOW_EMULATORS!=="1"||!projectId.startsWith("demo-")))fail(503,"Unsafe emulator configuration.");
 let serviceAccount;
 if(!emulator){
  if(!process.env.FIREBASE_SERVICE_ACCOUNT_JSON)fail(503,"Firebase is not configured. Contact the site operator.");
  serviceAccount=JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  if(serviceAccount.project_id!==projectId)fail(503,"Firebase service identity does not match project configuration.");
 }
 backend={...connect({projectId,serviceAccount,...(emulator?{firestoreEmulator:process.env.FIRESTORE_EMULATOR_HOST,authEmulator:process.env.FIREBASE_AUTH_EMULATOR_HOST}:{})}),projectId,emulator};
 return backend;
}
export const ref=(name:string,id:number|string)=>firebase().db.collection(name).doc(String(id));
export async function get(name:string,id:number|string,tx?:Transaction):Promise<Row|null>{const snap=await (tx?tx.get(ref(name,id)):ref(name,id).get());return snap.exists?snap.data()!:null}
export async function must(name:string,id:number|string,tx?:Transaction):Promise<Row>{const row=await get(name,id,tx);if(!row)fail(404,"Not found.");return row}
export const keyRef=(key:string)=>ref("unique_keys",hash(key));
export async function lockFree(tx:Transaction,key:string,exclude?:number){const s=await tx.get(keyRef(key));if(s.exists&&s.data()?.id!==exclude)fail(400,"This value is already registered.");}
export const lock=(tx:Transaction,key:string,id:number)=>tx.set(keyRef(key),{id});
export const unlock=(tx:Transaction,key:string)=>tx.delete(keyRef(key));
export function numeric(v:unknown):number{const n=typeof v==="number"?v:typeof v==="string"&&/^\d+$/.test(v)?Number(v):NaN;if(!Number.isSafeInteger(n)||n<1)fail(400,"Invalid identifier.");return n}
export const str=(max:number,min=0)=>z.string().trim().min(min).max(max);
export const pass=z.string().min(8).max(128);
export const parse=<T>(schema:z.ZodType<T>,body:unknown):T=>{const r=schema.safeParse(body);if(!r.success)fail(400,r.error.issues.map(i=>i.path.join(".")+": "+i.message).join("; ").slice(0,500));return r.data};
export const obj=(body:unknown):Row=>parse(z.record(z.string(),z.unknown()),body);
export const owned=(row:Row,u:Row)=>{if(row.owner!==u.id)fail(404,"Not found.");return row};
export const active=async(tx:Transaction,u:Row)=>{const p=await must("profiles",u.id,tx);if(!p.active||p.uid!==u.uid)fail(403,"Account is unavailable.");return p};
export const verified=(u:Row)=>{if(process.env.REQUIRE_VERIFIED_EMAIL!=="0"&&!u.email_verified)fail(403,"Verify your email in Profile before publishing or submitting.")};
export function pageNumber(p:URLSearchParams){const n=Number(p.get("page")||1);if(!Number.isSafeInteger(n)||n<1||n>200)fail(400,"Invalid page.");return n}
export function query(name:string):Query{return firebase().db.collection(name)}
export const eq=(name:string,field:string,v:any)=>query(name).where(field,"==",v);
export const sort=(q:Query)=>q.orderBy("created","desc");
export const data=async(q:Query):Promise<Row[]> => (await q.get()).docs.map(d=>d.data());
export const size=async(q:Query)=> (await q.count().get()).data().count;
export const page=async(q:Query,p:URLSearchParams,mapper?:(r:Row)=>unknown)=>{
 const n=pageNumber(p);const [count,rows]=await Promise.all([size(q),data(sort(q).offset((n-1)*PAGE).limit(PAGE))]);
 return {count,next:n*PAGE<count?n+1:null,previous:n>1?n-1:null,results:rows.map(mapper||((x:Row)=>x))};
};
export const compactPage=(rows:Row[],p:URLSearchParams,limited=false)=>{const n=pageNumber(p);return {count:rows.length,next:n*PAGE<rows.length?n+1:null,previous:n>1?n-1:null,results:rows.slice((n-1)*PAGE,n*PAGE),search_limited:limited}};
export async function all(name:string,field:string,v:any,limit=100):Promise<Row[]>{return data(eq(name,field,v).limit(limit))}
export async function batchById(name:string,ids:number[]):Promise<Map<number,Row>>{
 const result=new Map<number,Row>();const unique=[...new Set(ids)];for(let i=0;i<unique.length;i+=200){const group=unique.slice(i,i+200);if(group.length)for(const d of await firebase().db.getAll(...group.map(n=>ref(name,n))))if(d.exists)result.set(d.data()!.id,d.data()!)}return result;
}
export async function activeOwners(rows:Row[]){const owners=await batchById("profiles",rows.map(r=>r.owner));return rows.filter(r=>owners.get(r.owner)?.active)}
export function publicListing(r:Row){const {id,owner,owner_name,title,description,genre,mood,language,spotify_url,created}=r;return {id,owner,owner_name,title,description,genre,mood,language,spotify_url,created,...(r.kind==="playlist"?{country:r.country,accepting:r.accepting,verified:r.verified}:{discoverable:r.discoverable})}}
export async function visible(r:Row|null){return !!r&&r.public===true&&!!(await get("profiles",r.owner))?.active}
export async function rate(key:string,max:number,windowSeconds=60){
 const tick=Math.floor(Date.now()/1000/windowSeconds),r=ref("rate_limits",hash(key+":"+tick+":"+windowSeconds));
 await firebase().db.runTransaction(async tx=>{const s=await tx.get(r),count=s.data()?.count||0;if(count>=max)fail(429,"Too many requests. Please try again later.");tx.set(r,{count:count+1,expires_at:new Date((tick+2)*windowSeconds*1000)})});
 // Firestore TTL needs billing, so expired counters are swept now and then by the app itself.
 if(Math.random()<0.02)try{const old=await query("rate_limits").where("expires_at","<",new Date()).limit(100).get();if(!old.empty){const batch=firebase().db.batch();for(const d of old.docs)batch.delete(d.ref);await batch.commit()}}catch{console.error("Rate limit cleanup failed.")}
}
export async function notice(tx:Transaction,user:number,body:string){const id=newId();tx.create(ref("notifications",id),{id,user,body:body.slice(0,250),read:false,created:stamp()})}
export function same(a:string,b:string){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)}
export const cookieToken=()=>randomBytes(32).toString("hex");
export async function authRest(endpoint:string,body:Row){
 const {emulator}=firebase();const key=process.env.FIREBASE_WEB_API_KEY||(emulator?"fake-api-key":"");
 if(!key)fail(503,"Firebase Authentication is not configured.");
 const base=emulator?"http://"+process.env.FIREBASE_AUTH_EMULATOR_HOST+"/identitytoolkit.googleapis.com/v1":"https://identitytoolkit.googleapis.com/v1";
 const res=await fetch(base+"/accounts:"+endpoint+"?key="+encodeURIComponent(key),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(12000)});
 const d=await res.json();if(!res.ok){if(res.status===429||d.error?.message==="TOO_MANY_ATTEMPTS_TRY_LATER")fail(429,"Too many attempts. Try again later.");if(res.status>=500)fail(503,"Authentication temporarily unavailable.");fail(400,"Could not complete authentication request.")}return d;
}
export async function sessionUser(token:string|undefined,includeInactive=false):Promise<Row|null>{
 if(!token)return null;
 const {auth}=firebase();let decoded;try{decoded=await auth.verifySessionCookie(token,true)}catch(e:any){if(["auth/session-cookie-expired","auth/session-cookie-revoked","auth/invalid-session-cookie","auth/argument-error","auth/user-disabled","auth/user-not-found","auth/invalid-argument"].includes(e.code))return null;throw e}
 const identity=await get("identities",decoded.uid);if(!identity)return null;
 const profile=await get("profiles",identity.id);if(!profile||(!profile.active&&!includeInactive)||profile.uid!==decoded.uid)return null;
 // The revocation check above already fetched the account.
 const user=decoded.user;
 if(user.disabled&&!includeInactive)return null;
 return {...profile,email:user.email||"",email_verified:user.emailVerified,verification_required:process.env.REQUIRE_VERIFIED_EMAIL!=="0",admin:user.customClaims?.admin===true};
}
export function me(u:Row){const {id,username,email,email_verified,verification_required,display_name,bio,artist,curator,genres,country,email_notifications,admin}=u;return {id,username,email,email_verified,verification_required,display_name,bio,artist,curator,genres,country,email_notifications,admin}}
export function publicProfile(u:Row){const {id,username,display_name,bio,artist,curator,genres,country}=u;return {id,username,display_name,bio,artist,curator,genres,country}}
export function requireUser(u:Row|null):Row{if(!u||!u.active)fail(401,"Sign in to continue.");return u}
