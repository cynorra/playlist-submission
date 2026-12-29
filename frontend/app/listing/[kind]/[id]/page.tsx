import PublicHeader from "../../../../components/public-header";
import {notFound} from "next/navigation";
import {ListingView,listingMeta,type Listing} from "../../../../components/member-views";
import {publicApi} from "../../../../server/public-api";
import {toMetadata} from "../../../../server/member-metadata";
import type {Metadata} from "next";
type P={kind:string;id:string};
async function get(p:P):Promise<Listing|null>{
 if(!["track","playlist"].includes(p.kind)||!/^\d+$/.test(p.id))return null;
 return publicApi<Listing|null>([p.kind+"s",p.id],null);
}
export async function generateMetadata({params}:{params:Promise<P>}):Promise<Metadata>{const q=await params,d=await get(q);return d?toMetadata(listingMeta(d,q.kind,q.id)):{robots:{index:false,follow:false}}}
export default async function Page({params}:{params:Promise<P>}){const q=await params,d=await get(q);if(!d)notFound();return <><PublicHeader/><ListingView i={d} p={q}/></>}
