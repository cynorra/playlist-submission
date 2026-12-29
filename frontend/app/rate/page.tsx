import Link from "next/link";
import {canonical} from "../../server/canonical";
import PublicHeader from "../../components/public-header";
import PublicFooter from "../../components/public-footer";
import Rate from "../../components/rate";

export const metadata={...canonical("/rate"),title:"Rate new songs",description:"Listen to tracks from independent artists on Spotify and tell them whether you liked them."};

export default function Page(){return <><PublicHeader/><article className="article-shell">
<h1>Listen, then say what you think.</h1>
<p>Independent artists share their tracks to hear honest reactions. Open a song on Spotify, press play and stay at least 35 seconds. When you come back, answer one question: did you like it?</p>
<Rate/>
<h2>How ratings work</h2>
<p>You rate each track once and cannot rate your own. Artists see how many people liked or did not like each track, never a list of names. Rating earns no points and no payment, because rewarding people to stream is against Spotify’s rules and would hurt the artists.</p>
<p>Want your song here? Add it in <Link prefetch={false} href="/artist">Artist Studio</Link> and turn on “Show in public discovery”.</p>
</article><PublicFooter/></>}
