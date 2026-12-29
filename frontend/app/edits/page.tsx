import Link from "next/link";
import {canonical} from "../../server/canonical";
import PublicHeader from "../../components/public-header";
import PublicFooter from "../../components/public-footer";
import Edits from "../../components/edits";

export const metadata={...canonical("/edits"),title:"Edits and sharing points",description:"Editors and artists: make short videos with independent tracks, earn points after review and use them for a spot on this page."};

export default function Page(){return <><PublicHeader/><article className="article-shell">
<h1>Make an edit. Earn a spot.</h1>
<p>Independent artists put a track up here. You make a short video with it for TikTok, Instagram Reels or YouTube Shorts, send us the link, and earn points once a moderator has checked it. Points buy a week of visibility on this page, for your own track or for your editor profile.</p>
<Edits/>
<h2>Weekly edit contest</h2>
<p>One track a week, everyone cuts their own edit to it. The team picks up to three winners, their names stay on the home page for a week and every past winner is listed on the <Link prefetch={false} href="/winners">Winners page</Link>.</p>
<h2>If you make edits</h2>
<p>You do not need to release music. Pick a featured track, cut it to your own footage and post it. With enough points you can put your profile in the editor spotlight, where artists looking for someone to work with can find you.</p>
<h2>If you make music</h2>
<p>Add your track in <Link prefetch={false} href="/artist">Artist Studio</Link>, then spend points to feature it here with a link to the audio. You can only earn those points by sharing other members’ tracks, so the list stays a swap between people who take part.</p>
<h2>Just want to listen?</h2>
<p><Link prefetch={false} href="/rate">Rate new songs</Link>: listen on Spotify and say whether you liked it. Rating is for feedback only and earns no points.</p>
<h2>What makes a video count</h2>
<ul>
<li>It uses the featured track and you posted it yourself, publicly.</li>
<li>It says it is part of a sharing campaign, for example with #ad in the caption or the platform’s paid-partnership label.</li>
<li>The footage is yours or footage you are allowed to use. Clips from films, anime, games or sports broadcasts can get a video removed.</li>
<li>No bought views, bots or repeated uploads of the same clip.</li>
</ul>
<p>Points have no cash value and never buy a playlist place, a curator review, streams or followers. Read the <Link prefetch={false} href="/terms">terms of use</Link>.</p>
</article><PublicFooter/></>}
