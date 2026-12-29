import Link from "next/link";
import PublicHeader from "../components/public-header";
import PublicFooter from "../components/public-footer";
export const metadata={title:"Page not found",robots:{index:false,follow:true}};
export default function NotFound(){return <><PublicHeader/><main className="article-shell"><article><h1>That page is not here</h1><p>The address may be mistyped, or the playlist, track or profile it pointed to is no longer public.</p><p><Link href="/">Go to the home page</Link>, <Link href="/playlists">browse playlists</Link> or <Link href="/guides">read the guides</Link>.</p></article></main><PublicFooter/></>}
