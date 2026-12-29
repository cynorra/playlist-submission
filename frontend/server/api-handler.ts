import "server-only";
import {ApiError,cookieToken,fail,firebase,me,obj,rate,same,sessionUser} from "./firebase/core";
import {dispatch} from "./firebase/dispatch";
const MAX_BODY=32*1024,SESSION_MS=5*24*60*60*1000;
function originConfig(url:URL){
 const emulator=!!process.env.FIREBASE_AUTH_EMULATOR_HOST;
 const configured=process.env.PUBLIC_URL;
 if(!configured&&!emulator)fail(503,"PUBLIC_URL must be configured.");
 let origin:URL;try{origin=new URL(configured||url.origin)}catch{fail(503,"Invalid public URL.")}
 if(!emulator&&origin.protocol!=="https:")fail(503,"HTTPS is required.");
 if(emulator&&(!["localhost","127.0.0.1"].includes(origin.hostname)||origin.protocol!=="http:"))fail(503,"Emulator origin must be local.");
 return {origin:origin.origin,secure:origin.protocol==="https:",prefix:origin.protocol==="https:"?"__Host-":""}
}
const HEADERS={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY"};
function response(body:unknown,status=200){return status===204?new Response(null,{status,headers:HEADERS}):Response.json(body,{status,headers:HEADERS})}
function readCookie(req:Request,name:string){for(const part of (req.headers.get("cookie")||"").split(";")){const i=part.indexOf("=");if(i>0&&part.slice(0,i).trim()===name)return part.slice(i+1).trim()}}
function setCookie(r:Response,name:string,value:string,sameSite:"Strict"|"Lax",secure:boolean,age:number){r.headers.append("Set-Cookie",name+"="+value+"; Path=/; Max-Age="+age+"; HttpOnly; SameSite="+sameSite+(secure?"; Secure":""))}
// Cloudflare overwrites cf-connecting-ip itself. Elsewhere trust only a configured reverse proxy's final forwarding entry.
function clientIp(req:Request){
 if(process.env.PB_TRUST_PROXY==="cloudflare")return req.headers.get("cf-connecting-ip")||"unknown";
 return process.env.PB_TRUST_PROXY==="1"?(req.headers.get("x-forwarded-for")||"").split(",").at(-1)?.trim()||"unknown":"untrusted";
}
async function readBody(req:Request){
 if(!req.headers.get("content-type")?.toLowerCase().startsWith("application/json"))fail(415,"JSON required.");
 if(Number(req.headers.get("content-length")||0)>MAX_BODY)fail(413,"Request too large.");
 const reader=req.body?.getReader();if(!reader)return {};
 let length=0;const chunks:Uint8Array[]=[];for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>MAX_BODY){await reader.cancel();fail(413,"Request too large.")}chunks.push(value)}
 try{return obj(JSON.parse(Buffer.concat(chunks).toString("utf8")))}catch(e){if(e instanceof ApiError)throw e;fail(400,"Invalid JSON.")}
}
export async function handleApi(req:Request){
 try{
  firebase();const url=new URL(req.url);const {origin,secure,prefix}=originConfig(url);const sessionName=prefix+"pb_session",csrfName=prefix+"pb_csrf";
  const path=url.pathname.split("/").filter(Boolean).slice(1).map(decodeURIComponent),method=req.method;
  const existing=readCookie(req,csrfName)||"";
  const session=readCookie(req,sessionName);
  const inactiveDelete=path.join("/")==="account/delete"&&method==="POST";
  const u=await sessionUser(session,inactiveDelete);
  const csrfCookie=(r:Response,token:string)=>setCookie(r,csrfName,token,"Strict",secure,SESSION_MS/1000);
  const sessionCookie=(r:Response,token:string,age=SESSION_MS/1000)=>setCookie(r,sessionName,token,"Lax",secure,age);
  if(method==="GET"&&path.join("/")==="session"){
   const token=/^[a-f0-9]{64}$/.test(existing)?existing:cookieToken();
   const r=response({csrf:token,user:u?me(u):null,google_oauth_enabled:false,backend:"firebase"});csrfCookie(r,token);if(session&&!u)sessionCookie(r,"",0);return r
  }
  if(method!=="GET"){
   if(!existing||!same(existing,req.headers.get("x-csrftoken")||"")||req.headers.get("origin")!==origin)fail(403,"Security check failed. Refresh the page and retry.");
   const ip=clientIp(req);
   const isAuth=["register","login","account"].includes(path[0]);const scope=isAuth?"auth":path[0]==="submissions"?"submission":path[0]==="messages"?"message":"write";
   await rate(scope+":"+(u?"u"+u.id:"ip"+ip),isAuth?20:scope==="submission"?30:scope==="message"?60:100,60);
  }else if(["q","genre","mood","language","country","open","verified","match"].some(k=>url.searchParams.has(k))){
   const ip=clientIp(req);
   await rate("search:"+(u?"u"+u.id:"ip"+ip),90,60)
  }
  const result=await dispatch(path,method,url.searchParams,method==="POST"||method==="PATCH"?await readBody(req):{},u);
  if(result.idToken||result.clearSession){
   const token=cookieToken(),r=response({...result.body as object,csrf:token},result.status);csrfCookie(r,token);
   if(result.idToken){const decoded=await firebase().auth.verifyIdToken(result.idToken);if(Date.now()/1000-decoded.auth_time>5*60)fail(401,"Sign in again.");const s=await firebase().auth.createSessionCookie(result.idToken,{expiresIn:SESSION_MS});sessionCookie(r,s)}
   else sessionCookie(r,"",0);
   return r
  }
  return response(result.body,result.status)
 }catch(e:any){if(e instanceof ApiError)return response({detail:e.message},e.status);console.error("Firebase API error:",e?.code||e?.name||"unknown");return response({detail:"Service temporarily unavailable. Please retry."},503)}
}
