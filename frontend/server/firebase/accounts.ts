import "server-only";
import {z} from "zod";
import {active,authRest,data,eq,fail,firebase,get,keyRef,lock,lockFree,me,must,newId,parse,pass,publicListing,query,ref,stamp,str,type Row} from "./core";
import {forgetWinner} from "./contests";
import {FieldValue} from "./rest";
import {submissionView,messageView} from "./activity";
const registration=z.object({username:str(40,3).regex(/^[A-Za-z0-9_.-]+$/),email:z.string().trim().toLowerCase().email().max(254),password:pass,curator:z.boolean().default(false)});
const usernameKey=(s:string)=>"username:"+s.toLowerCase();
export async function registerAccount(body:Row){
 const input=parse(registration,body),{auth,db}=firebase();
 if(input.password.toLowerCase().includes(input.username.toLowerCase())||/^\d+$/.test(input.password))fail(400,"Choose a stronger password.");
 const k=usernameKey(input.username);if((await keyRef(k).get()).exists)fail(400,"Username unavailable.");
 // Firebase Auth owns credentials; Firestore stores no passwords or refresh tokens.
 const signed=await authRest("signUp",{email:input.email,password:input.password,returnSecureToken:true});const uid=String(signed.localId),id=newId();
 const p={id,uid,username:input.username,display_name:input.username,bio:"",artist:true,curator:input.curator,genres:"",country:"",email_notifications:false,active:true,created:stamp()};
 try{await db.runTransaction(async tx=>{await lockFree(tx,k);lock(tx,k,id);tx.create(ref("profiles",id),p);tx.create(ref("identities",uid),{id})})}
 catch(e){try{await auth.deleteUser(uid)}catch{console.error("Registration rollback failed; orphan Auth account needs operator cleanup.")}throw e}
 // A failed send must not fail a registration that already succeeded; Profile offers a resend.
 try{await authRest("sendOobCode",{requestType:"VERIFY_EMAIL",idToken:String(signed.idToken)})}catch{console.warn("Verification email not sent at registration.")}
 return {user:me({...p,email:input.email,email_verified:false,verification_required:process.env.REQUIRE_VERIFIED_EMAIL!=="0",admin:false}),idToken:String(signed.idToken)}
}
export async function loginAccount(body:Row){
 const s=parse(z.object({username:str(254,1),password:z.string().min(1).max(128)}),body);const {auth}=firebase();
 // Keep legacy username sign-in; email sign-in is supported too.
 let email=s.username;if(!email.includes("@")){
  const k=(await keyRef(usernameKey(s.username)).get()).data();if(!k)fail(400,"Incorrect credentials.");
  const row=await get("profiles",k.id);if(!row?.active)fail(400,"Incorrect credentials.");
  const user=await auth.getUser(row.uid).catch(()=>null);if(!user?.email||user.disabled)fail(400,"Incorrect credentials.");email=user.email;
 }
 let resp:Row;try{resp=await authRest("signInWithPassword",{email,password:s.password,returnSecureToken:true})}catch(e:any){if(e.status===429||e.status===503)throw e;fail(400,"Incorrect credentials.")}
 const identity=await get("identities",String(resp.localId));const row=identity?await get("profiles",identity.id):null;
 if(!row?.active||row.uid!==resp.localId)fail(400,"Incorrect credentials.");
 const record=await auth.getUser(row.uid);
 return {user:me({...row,email:record.email||"",email_verified:record.emailVerified,verification_required:process.env.REQUIRE_VERIFIED_EMAIL!=="0",admin:record.customClaims?.admin===true}),idToken:String(resp.idToken)}
}
export async function updateProfile(body:Row,u:Row){
 const v=parse(z.object({display_name:str(80,1),bio:str(1200),artist:z.boolean(),curator:z.boolean(),genres:str(250),country:str(80),email_notifications:z.boolean()}).partial(),body);
 // Notification delivery is in-app in Firebase mode. Don't advertise unconfigured email notices.
 if(v.email_notifications===true)fail(400,"Email notifications are not configured. In-app notifications remain enabled.");
 await firebase().db.runTransaction(async tx=>{await active(tx,u);tx.update(ref("profiles",u.id),v)});return me({...u,...v})
}
export async function requestVerification(u:Row){
 if(u.email_verified)return {detail:"Email already verified."};
 const customToken=await firebase().auth.createCustomToken(u.uid);
 const res=await authRest("signInWithCustomToken",{token:customToken,returnSecureToken:true});
 await authRest("sendOobCode",{requestType:"VERIFY_EMAIL",idToken:res.idToken});
 return {detail:"Verification email sent."}
}
export async function verifyCode(body:Row){const token=parse(str(2048,1),body.token);await authRest("update",{oobCode:token});return {detail:"Email verified. You can now use all marketplace features."}}
export async function forgot(body:Row){
 const email=parse(z.string().trim().email().max(254),body.email);
 // Always generic, including nonexistent accounts. Unverified members can recover too: only the mailbox owner receives the link.
 try{const user=await firebase().auth.getUserByEmail(email);if(!user.disabled)await authRest("sendOobCode",{requestType:"PASSWORD_RESET",email})}catch(e:any){if(e.status===429)throw e;console.warn("Recovery request not completed by provider.")}
 return {detail:"If an account matches that address, a recovery link will be sent."}
}
export async function reset(body:Row){const oobCode=parse(str(2048,1),body.token),newPassword=parse(pass,body.password);await authRest("resetPassword",{oobCode,newPassword});return {detail:"Password changed. Sign in with your new password."}}
async function checkPassword(body:Row,u:Row){const password=parse(z.string().min(1).max(128),body.password);try{const result=await authRest("signInWithPassword",{email:u.email,password,returnSecureToken:true});if(result.localId!==u.uid)fail(403,"Current password is incorrect.")}catch(e:any){if(e.status===429||e.status===503)throw e;fail(403,"Current password is incorrect.")}}
const accountQueries=(id:number)=>({
 playlists:eq("playlists","owner",id),tracks:eq("tracks","owner",id),submissions:query("submissions").where("parties","array-contains",id),messages:query("messages").where("parties","array-contains",id),
 favorites:eq("favorites","user",id),following:eq("follows","user",id),followers:eq("follows","target",id),collections:eq("collections","owner",id),smart_links:eq("smart_links","owner",id),notifications:eq("notifications","user",id),reports:eq("reports","reporter",id),verifications:eq("verifications","owner",id),edit_posts:eq("edit_posts","user",id),edit_features:eq("edit_features","user",id),edit_scores:eq("edit_scores","user",id),track_votes:eq("track_votes","user",id),track_listens:eq("track_listens","user",id)
});
export async function exportAccount(body:Row,u:Row){
 await checkPassword(body,u);const qs=accountQueries(u.id);const entries=await Promise.all(Object.entries(qs).map(async ([name,q])=>[name,await data(q)] as const));
 const all=Object.fromEntries(entries);all.playlists=all.playlists.map(publicListing);all.tracks=all.tracks.map(publicListing);all.submissions=all.submissions.map(submissionView);all.messages=all.messages.map(messageView);
 return {account:{id:u.id,username:u.username,email:u.email,joined:u.created,email_verified:u.email_verified},profile:me(u),...all}
}
export async function deleteAccount(body:Row,u:Row){
 await checkPassword(body,u);if(body.confirmation!=="DELETE")fail(400,"Type DELETE to confirm.");if(u.admin)fail(403,"Staff account deletion requires an administrator.");
 const {auth,db}=firebase();
 // Tombstone first; authorized writes re-check active within transactions. Repeated DELETE is safe.
 await ref("profiles",u.id).update({active:false,deletion_pending:true});
 const qs=accountQueries(u.id);
 // Remove related records and all unique reservations. Batch <= 400 writes with bounded loops.
 const clean=async(q:ReturnType<typeof query>,extra?:(r:Row)=>string[])=>{
  for(;;){const snap=await q.limit(150).get();if(snap.empty)break;const batch=db.batch();for(const doc of snap.docs){const r=doc.data();batch.delete(doc.ref);for(const key of extra?.(r)||[])batch.delete(keyRef(key))}await batch.commit()}
 };
 const playlists=await data(qs.playlists),tracks=await data(qs.tracks);
 for(const p of playlists){
  await clean(eq("favorites","playlist",p.id));await clean(eq("verifications","playlist",p.id),()=>["verification:"+p.id]);
  await clean(eq("reports","kind","playlist").where("target","==",p.id),r=>["report:"+r.reporter+":"+r.kind+":"+r.target]);
  
  for(;;){const snap=await query("collections").where("playlist_ids","array-contains",p.id).limit(200).get();if(snap.empty)break;const batch=db.batch();for(const d of snap.docs)batch.update(d.ref,{playlist_ids:FieldValue.arrayRemove(p.id)});await batch.commit()}
 }
 for(const t of tracks)await clean(eq("reports","kind","track").where("target","==",t.id),r=>["report:"+r.reporter+":"+r.kind+":"+r.target]);
 for(const l of await data(qs.smart_links))await clean(eq("reports","kind","smart_link").where("target","==",l.id),r=>["report:"+r.reporter+":"+r.kind+":"+r.target]);
 await clean(qs.submissions,r=>["submission:"+r.track+":"+r.playlist]);await clean(qs.messages);await clean(qs.favorites);await clean(qs.following);await clean(qs.followers);
 await clean(qs.collections,r=>["collection:"+u.id+":"+r.title.toLowerCase()]);await clean(qs.smart_links,r=>["slug:"+r.slug]);await clean(qs.notifications);
 await clean(qs.reports,r=>["report:"+r.reporter+":"+r.kind+":"+r.target]);await clean(qs.verifications,r=>["verification:"+r.playlist]);
 await clean(qs.edit_posts,r=>r.status==="rejected"?[]:[r.key]);await clean(qs.edit_features);await clean(qs.edit_scores);await forgetWinner(u.id);await clean(qs.track_votes);await clean(qs.track_listens);
 await clean(qs.playlists,r=>["playlist:"+r.spotify_url]);await clean(qs.tracks,r=>["track:"+u.id+":"+r.spotify_url]);
 // Auth has no Firestore distributed transaction. If final cleanup fails, inert profile can be purged by operator.
 await auth.deleteUser(u.uid);const finish=db.batch();finish.delete(ref("identities",u.uid));finish.delete(ref("profiles",u.id));finish.delete(keyRef(usernameKey(u.username)));await finish.commit();
 return {detail:"Account deleted."}
}
