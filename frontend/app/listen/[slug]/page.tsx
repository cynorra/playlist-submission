import PublicHeader from "../../../components/public-header";
import {notFound} from "next/navigation";
import {SmartLinkView,smartLinkMeta,type SmartLink} from "../../../components/member-views";
import {publicApi} from "../../../server/public-api";
import {toMetadata} from "../../../server/member-metadata";
import type {Metadata} from "next";
type P={slug:string};
async function get(slug:string):Promise<SmartLink|null>{if(!/^[a-z0-9-]{3,64}$/.test(slug))return null;return publicApi<SmartLink|null>(["public-links",slug],null)}
export async function generateMetadata({params}:{params:Promise<P>}):Promise<Metadata>{const q=await params,d=await get(q.slug);return d?toMetadata(smartLinkMeta(d)):{title:"Release link",robots:{index:false,follow:true}}}
export default async function Page({params}:{params:Promise<P>}){const q=await params,d=await get(q.slug);if(!d)notFound();return <><PublicHeader/><SmartLinkView p={d}/></>}
