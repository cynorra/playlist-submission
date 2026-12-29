import Link from "next/link";
import {canonical} from "../../server/canonical";
import PublicHeader from "../../components/public-header";
import PublicFooter from "../../components/public-footer";
import Winners from "../../components/winners";

// Not indexed until there are winners to show.
export const metadata={...canonical("/winners"),title:"Edit contest winners",description:"Winning edits from the weekly Playlist Submission contest and the editors who made them.",robots:{index:false,follow:true}};

export default function Page(){return <><PublicHeader/><article className="article-shell">
<h1>Winning edits.</h1>
<p>Every week editors cut their own video to one track. These are the ones the team picked. Want in? <Link prefetch={false} href="/edits">Enter this week’s contest</Link>.</p>
<Winners/>
</article><PublicFooter/></>}
