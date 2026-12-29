import "server-only";
import {createPublicKey,createSign,createVerify,randomBytes} from "node:crypto";

// The part of firebase-admin this app uses, over Firebase's REST APIs.
// firebase-admin needs gRPC and cannot run on Cloudflare Workers; plain fetch can.
export type Config={projectId:string;serviceAccount?:{client_email:string;private_key:string};firestoreEmulator?:string;authEmulator?:string};
type Json=Record<string,any>;
const b64=(v:unknown)=>Buffer.from(typeof v==="string"?v:JSON.stringify(v)).toString("base64url");
const now=()=>Math.floor(Date.now()/1000);
const authError=(code:string)=>Object.assign(new Error(code),{code});

const FIELD=Symbol("fieldValue");
export const FieldValue={arrayRemove:(...values:unknown[])=>({[FIELD]:"removeAllFromArray",values})};
const transform=(v:any):v is {[FIELD]:string;values:unknown[]}=>!!v&&typeof v==="object"&&FIELD in v;

function encode(v:any):Json{
 if(v===null)return {nullValue:null};
 if(typeof v==="boolean")return {booleanValue:v};
 if(typeof v==="number")return Number.isSafeInteger(v)?{integerValue:String(v)}:{doubleValue:v};
 if(typeof v==="string")return {stringValue:v};
 if(v instanceof Date)return {timestampValue:v.toISOString()};
 if(Array.isArray(v))return {arrayValue:{values:v.map(encode)}};
 return {mapValue:{fields:fields(v)}};
}
const fields=(o:Json):Json=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!==undefined).map(([k,v])=>[k,encode(v)]));
function decode(v:Json):any{
 if("nullValue" in v)return null;
 if("integerValue" in v)return Number(v.integerValue);
 if("timestampValue" in v)return new Date(v.timestampValue);
 if("arrayValue" in v)return (v.arrayValue.values||[]).map(decode);
 if("mapValue" in v)return plain(v.mapValue.fields);
 return v.booleanValue??v.doubleValue??v.stringValue;
}
const plain=(f:Json={}):Json=>Object.fromEntries(Object.entries(f).map(([k,v])=>[k,decode(v as Json)]));

export function connect(config:Config){
 const {projectId,serviceAccount,firestoreEmulator,authEmulator}=config;
 const root="projects/"+projectId+"/databases/(default)/documents";
 const firestoreUrl=(firestoreEmulator?"http://"+firestoreEmulator:"https://firestore.googleapis.com")+"/v1/"+root;
 const identityUrl=(authEmulator?"http://"+authEmulator+"/identitytoolkit.googleapis.com":"https://identitytoolkit.googleapis.com")+"/v1/projects/"+projectId;

 function sign(claims:Json){
  if(!serviceAccount)throw authError("app/no-credential");
  const input=b64({alg:"RS256",typ:"JWT"})+"."+b64(claims);
  return input+"."+createSign("RSA-SHA256").update(input).sign(serviceAccount.private_key,"base64url");
 }
 let access={token:"",expires:0};
 async function accessToken(){
  if(access.expires>now()+60)return access.token;
  const iat=now(),assertion=sign({iss:serviceAccount?.client_email,scope:"https://www.googleapis.com/auth/cloud-platform",aud:"https://oauth2.googleapis.com/token",iat,exp:iat+3600});
  const res=await fetch("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion}),signal:AbortSignal.timeout(12000)});
  const d:Json=await res.json();if(!res.ok)throw authError("app/invalid-credential");
  access={token:d.access_token,expires:iat+Number(d.expires_in)};return access.token;
 }
 async function call(url:string,body:Json,emulated:boolean):Promise<any>{
  const res=await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+(emulated?"owner":await accessToken()),"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  const d:any=await res.json();
  if(!res.ok){const e=(Array.isArray(d)?d[0]:d)?.error;throw Object.assign(new Error(e?.message||"Request failed"),{code:e?.status||String(res.status)})}
  return d;
 }
 const store=(method:string,body:Json)=>call(firestoreUrl+method,body,!!firestoreEmulator);

 type Snapshot={id:string;exists:boolean;ref:DocRef;data:()=>Json|undefined};
 const snapshot=(ref:DocRef,doc?:Json):Snapshot=>{const value=doc?plain(doc.fields):undefined;return {id:ref.id,exists:!!doc,ref,data:()=>value}};
 async function read(refs:DocRef[],transaction?:string):Promise<Snapshot[]>{
  if(!refs.length)return [];
  const rows:Json[]=await store(":batchGet",{documents:refs.map(r=>r.name),...(transaction?{transaction}:{})});
  const found=new Map(rows.filter(r=>r.found).map(r=>[r.found.name,r.found]));
  return refs.map(r=>snapshot(r,found.get(r.name)));
 }
 const write={
  set:(r:DocRef,d:Json)=>({update:{name:r.name,fields:fields(d)}}),
  create:(r:DocRef,d:Json)=>({update:{name:r.name,fields:fields(d)},currentDocument:{exists:false}}),
  update:(r:DocRef,d:Json)=>{
   const entries=Object.entries(d).filter(([,v])=>v!==undefined);
   const values=Object.fromEntries(entries.filter(([,v])=>!transform(v)));
   return {update:{name:r.name,fields:fields(values)},updateMask:{fieldPaths:Object.keys(values)},currentDocument:{exists:true},
    updateTransforms:entries.filter(([,v])=>transform(v)).map(([fieldPath,v]:[string,any])=>({fieldPath,[v[FIELD]]:{values:v.values.map(encode)}}))};
  },
  delete:(r:DocRef)=>({delete:r.name})
 };
 const commit=(writes:Json[],transaction?:string)=>store(":commit",{writes,...(transaction?{transaction}:{})});

 class DocRef{
  name:string;
  constructor(public collection:string,public id:string){
   if(!id||id.includes("/"))throw authError("invalid-argument");
   this.name=root+"/"+collection+"/"+id;
  }
  async get(){return (await read([this]))[0]}
  async set(d:Json){await commit([write.set(this,d)])}
  async update(d:Json){await commit([write.update(this,d)])}
  async delete(){await commit([write.delete(this)])}
 }

 const operators:Record<string,string>={"==":"EQUAL","<":"LESS_THAN",">":"GREATER_THAN","array-contains":"ARRAY_CONTAINS"};
 type Parts={filters:Json[];order:Json[];limit?:number;offset?:number};
 class Query{
  constructor(public collectionId:string,protected parts:Parts={filters:[],order:[]}){}
  private with(p:Partial<Parts>){return new Query(this.collectionId,{...this.parts,...p})}
  where(field:string,op:string,value:unknown){return this.with({filters:[...this.parts.filters,{fieldFilter:{field:{fieldPath:field},op:operators[op],value:encode(value)}}]})}
  orderBy(field:string,direction:"asc"|"desc"="asc"){return this.with({order:[...this.parts.order,{field:{fieldPath:field},direction:direction==="desc"?"DESCENDING":"ASCENDING"}]})}
  limit(limit:number){return this.with({limit})}
  offset(offset:number){return this.with({offset})}
  structured(){
   const {filters,order,limit,offset}=this.parts;
   return {from:[{collectionId:this.collectionId}],...(filters.length?{where:{compositeFilter:{op:"AND",filters}}}:{}),...(order.length?{orderBy:order}:{}),...(limit!==undefined?{limit}:{}),...(offset?{offset}:{})};
  }
  async run(transaction?:string){
   const rows:Json[]=await store(":runQuery",{structuredQuery:this.structured(),...(transaction?{transaction}:{})});
   const docs=rows.filter(r=>r.document).map(r=>{const s=snapshot(new DocRef(this.collectionId,r.document.name.split("/").pop()),r.document);return {...s,data:()=>s.data()!}});
   return {docs,empty:!docs.length,size:docs.length};
  }
  get(){return this.run()}
  count(){return {get:async()=>{
   const rows:Json[]=await store(":runAggregationQuery",{structuredAggregationQuery:{structuredQuery:this.structured(),aggregations:[{alias:"total",count:{}}]}});
   const total=Number(rows[0]?.result?.aggregateFields?.total?.integerValue||0);return {data:()=>({count:total})};
  }}}
 }
 class Collection extends Query{doc(id:string){return new DocRef(this.collectionId,id)}}

 class Batch{
  protected writes:Json[]=[];
  set(r:DocRef,d:Json){this.writes.push(write.set(r,d))}
  create(r:DocRef,d:Json){this.writes.push(write.create(r,d))}
  update(r:DocRef,d:Json){this.writes.push(write.update(r,d))}
  delete(r:DocRef){this.writes.push(write.delete(r))}
  async commit(){if(this.writes.length)await commit(this.writes)}
 }
 class Transaction extends Batch{
  constructor(private id:string){super()}
  get(target:DocRef):Promise<Snapshot>;
  get(target:Query):ReturnType<Query["run"]>;
  get(target:DocRef|Query):Promise<any>{return target instanceof DocRef?read([target],this.id).then(r=>r[0]):target.run(this.id)}
  async commit(){await commit(this.writes,this.id)}
 }

 const db={
  collection:(name:string)=>new Collection(name),
  getAll:(...refs:DocRef[])=>read(refs),
  batch:()=>new Batch(),
  bulkWriter(){
   const writes:Json[]=[];const queue=(w:Json)=>{writes.push(w);return Promise.resolve()};
   return {update:(r:DocRef,d:Json)=>queue(write.update(r,d)),delete:(r:DocRef)=>queue(write.delete(r)),close:async()=>{while(writes.length)await commit(writes.splice(0,400))}};
  },
  async runTransaction<T>(work:(tx:Transaction)=>Promise<T>):Promise<T>{
   let previous:string|undefined;
   for(let attempt=1;;attempt++){
    const {transaction}=await store(":beginTransaction",{options:{readWrite:previous?{retryTransaction:previous}:{}}});
    const tx=new Transaction(transaction);
    try{const result=await work(tx);await tx.commit();return result}
    catch(e:any){
     await store(":rollback",{transaction}).catch(()=>{});
     if(e?.code!=="ABORTED"||attempt>=5)throw e;
     previous=transaction;await new Promise(done=>setTimeout(done,attempt*100+randomBytes(1)[0]));
    }
   }
  }
 };

 // --- Authentication ---
 const certs=new Map<string,{keys:Record<string,any>;until:number}>();
 async function publicKey(url:string,kid:string){
  let entry=certs.get(url);
  if(!entry||entry.until<now()||!entry.keys[kid]){
   const res=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!res.ok)throw authError("auth/internal-error");
   const d:Json=await res.json();
   const keys=Array.isArray(d.keys)?Object.fromEntries(d.keys.map((k:Json)=>[k.kid,createPublicKey({key:k as any,format:"jwk"})])):Object.fromEntries(Object.entries(d).map(([k,pem])=>[k,createPublicKey(pem as string)]));
   entry={keys,until:now()+3600};certs.set(url,entry);
  }
  const key=entry.keys[kid];if(!key)throw authError("auth/argument-error");return key;
 }
 async function verifyToken(token:string,issuer:string,keysUrl:string,expired:string){
  const [head,body,signature]=token.split(".");let header:Json,claims:Json;
  try{header=JSON.parse(Buffer.from(head,"base64url").toString());claims=JSON.parse(Buffer.from(body,"base64url").toString())}catch{throw authError("auth/argument-error")}
  // The Auth emulator issues unsigned tokens; every other token must carry Google's signature.
  if(!authEmulator){
   if(header.alg!=="RS256"||!signature)throw authError("auth/argument-error");
   const key=await publicKey(keysUrl,String(header.kid));
   if(!createVerify("RSA-SHA256").update(head+"."+body).verify(key,signature,"base64url"))throw authError("auth/argument-error");
  }
  if(claims.aud!==projectId||claims.iss!==issuer+projectId||typeof claims.sub!=="string"||!claims.sub||claims.iat>now()+300)throw authError("auth/argument-error");
  if(!(claims.exp>now()))throw authError(expired);
  return {...claims,uid:claims.sub as string,auth_time:Number(claims.auth_time)};
 }
 const identity=(method:string,body:Json)=>call(identityUrl+method,body,!!authEmulator);
 async function lookup(body:Json){
  const user=(await identity("/accounts:lookup",body)).users?.[0];if(!user)throw authError("auth/user-not-found");
  return {uid:user.localId as string,email:user.email as string|undefined,emailVerified:!!user.emailVerified,disabled:!!user.disabled,validSince:Number(user.validSince||0),customClaims:JSON.parse(user.customAttributes||"{}") as Json};
 }
 const auth={
  getUser:(uid:string)=>lookup({localId:[uid]}),
  getUserByEmail:(email:string)=>lookup({email:[email]}),
  deleteUser:async(uid:string)=>{await identity("/accounts:delete",{localId:uid})},
  verifyIdToken:(token:string)=>verifyToken(token,"https://securetoken.google.com/","https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com","auth/id-token-expired"),
  async verifySessionCookie(cookie:string,checkRevoked:boolean){
   const claims:Json=await verifyToken(cookie,"https://session.firebase.google.com/","https://www.googleapis.com/identitytoolkit/v3/relyingparty/publicKeys","auth/session-cookie-expired");
   if(checkRevoked){const user=await lookup({localId:[claims.uid]});if(user.disabled)throw authError("auth/user-disabled");if(claims.auth_time<user.validSince)throw authError("auth/session-cookie-revoked");claims.user=user}
   return claims;
  },
  createSessionCookie:async(idToken:string,{expiresIn}:{expiresIn:number}):Promise<string>=>(await identity(":createSessionCookie",{idToken,validDuration:String(Math.floor(expiresIn/1000))})).sessionCookie,
  async createCustomToken(uid:string){
   const iat=now(),email=serviceAccount?.client_email||"firebase-auth-emulator@example.com";
   const claims={iss:email,sub:email,aud:"https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit",uid,iat,exp:iat+3600};
   return authEmulator?b64({alg:"none",typ:"JWT"})+"."+b64(claims)+".":sign(claims);
  }
 };
 return {db,auth};
}
export type Backend=ReturnType<typeof connect>;
export type Db=Backend["db"];
export type DocumentReference=ReturnType<ReturnType<Db["collection"]>["doc"]>;
export type Query=Omit<ReturnType<Db["collection"]>,"doc">;
export type Transaction=Parameters<Parameters<Db["runTransaction"]>[0]>[0];
