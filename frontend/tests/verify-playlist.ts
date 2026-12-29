import type {APIRequestContext} from "@playwright/test";
// Stands in for the moderator in specs that are not about moderation (emulator only).
export async function verifyPlaylist(request:APIRequestContext,id:number|string,value=true){
 const url="http://127.0.0.1:8085/v1/projects/demo-playlistbridge/databases/(default)/documents/playlists/"+id+"?updateMask.fieldPaths=verified";
 const r=await request.patch(url,{headers:{Authorization:"Bearer owner"},data:{fields:{verified:{booleanValue:value}}}});
 if(!r.ok())throw Error("Could not verify playlist "+id+": "+r.status());
}
