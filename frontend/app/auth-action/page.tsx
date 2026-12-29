import type {Metadata} from "next";
import AccountFlow from "../../components/account";
export const metadata:Metadata={title:"Account action",robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function Page({searchParams}:{searchParams:Promise<{mode?:string}>}){const {mode}=await searchParams;if(mode!=="verifyEmail"&&mode!=="resetPassword")return <main className="article-shell"><h1>Invalid account action</h1><p>Open the complete link from your email.</p></main>;return <AccountFlow kind={mode==="verifyEmail"?"verify":"reset"}/>}
