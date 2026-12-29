import {publicApi} from "../server/public-api";
export type PublicItem={id:number;owner:number;owner_name:string;title:string;description:string;genre:string;mood:string;language:string;country?:string;spotify_url:string;accepting?:boolean;verified?:boolean;discoverable?:boolean};
export async function getPublicDirectory(section:string):Promise<{count:number;results:PublicItem[]}>{
 return publicApi([section==="discovery"?"tracks":"playlists"],{count:0,results:[]})
}
