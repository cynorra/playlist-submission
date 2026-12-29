// Empty frame for member pages. worker.ts fills the slot; this address itself is never served.
import type {Metadata} from "next";
import PublicHeader from "../../components/public-header";
export const metadata:Metadata={robots:{index:false,follow:false}};
export default function Page(){return <><PublicHeader/><div id="pb-member"></div></>}
