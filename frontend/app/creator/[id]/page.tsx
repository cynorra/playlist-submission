import PublicHeader from "../../../components/public-header";
import {notFound} from "next/navigation";
import {CreatorView,creatorMeta,type Creator} from "../../../components/member-views";
import {publicApi} from "../../../server/public-api";
import {toMetadata} from "../../../server/member-metadata";
import type {Metadata} from "next";
type P={id:string};
async function get(id:string):Promise<Creator|null>{if(!/^\d+$/.test(id))return null;return publicApi<Creator|null>(["profiles",id],null)}
export async function generateMetadata({params}:{params:Promise<P>}):Promise<Metadata>{const q=await params,d=await get(q.id);return d?toMetadata(creatorMeta(d,q.id)):{title:"Creator",robots:{index:false,follow:true}}}
export default async function Page({params}:{params:Promise<P>}){const q=await params,d=await get(q.id);if(!d)notFound();return <><PublicHeader/><CreatorView p={d}/></>}
