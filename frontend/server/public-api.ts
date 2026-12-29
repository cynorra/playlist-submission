import "server-only";
import {publicRead} from "./firebase/dispatch";
// Server-rendered pages use the same public access checks as the API; no self-HTTP request.
export async function publicApi<T>(segments:string[],fallback:T):Promise<T>{
 try {
  if(process.env.BACKEND_PROVIDER==="django"){
   const base=process.env.BACKEND_URL||"http://127.0.0.1:8000";
   const r=await fetch(base+"/api/"+segments.join("/")+"/",{cache:"no-store",headers:{"X-Forwarded-Proto":"https"},signal:AbortSignal.timeout(4000)});
   if(r.ok)return await r.json() as T;
  }else{ return await publicRead(segments) as T }
 }catch{}
 return fallback
}
