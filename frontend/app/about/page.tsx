import Link from "next/link";
import {canonical} from "../../server/canonical";
import LegalPage from "../../components/legal-page";
import {publishedGuides} from "../../server/guide-schedule";

export const metadata={...canonical("/about"),title:"About Playlist Submission",description:"Playlist Submission is a free meeting place for independent artists and playlist curators, with no paid placement and no promised streams."};

export default function Page(){return <LegalPage title="Music discovery, built around people.">
<p>Playlist Submission, operated by Cynora, is an independent, free meeting place where artists find playlist curators and curators find new music that suits their listeners. It exists because the usual alternatives are unanswered messages on one side and paid offers that promise plays on the other.</p>
<h2>Who is behind it</h2>
<p>Playlist Submission is built and edited by Eren Şimşir. Eren started it after seeing how large the music industry is, and wanted independent artists to have a free way of reaching playlist curators within it.</p>
<h2>Why we built it</h2>
<p>Before building this site we tried several playlist submission services ourselves. The ones we tried expected payment, and some of what we saw left us doubting that real listeners were behind the numbers. So this site charges nothing to submit, sells no positions and never creates plays. It cannot check how every curator’s audience listens, which is why listings in the directory can be reported.{publishedGuides().some(g=>g.slug==="free-vs-paid-playlist-submission")&&<> Our <Link href="/guides/free-vs-paid-playlist-submission">comparison of free and paid submission</Link> sets out what other services publish about their prices and terms.</>}</p>
<h2>How it works</h2>
<p><strong>Artists</strong> add their own Spotify track links and send a short pitch to a playlist that is open for submissions. <strong>Curators</strong> describe how their playlist sounds, listen on their own terms and record a decision with optional feedback. A curator who accepts a song adds it on Spotify themselves. Playlist Submission never changes a playlist.</p>
<h2>What we will not do</h2>
<ul><li>Sell playlist positions or priority review.</li><li>Promise streams, followers or results.</li><li>Run automated or artificial listening.</li><li>Show invented members, counts or testimonials.</li></ul>
<h2>Guides</h2>
<p>Alongside the directory we publish <Link href="/guides">practical guides</Link> on pitching, releasing, reading listening data and curating. The <Link href="/editorial-policy">editorial policy</Link> explains how facts are sourced and corrected.</p>
<h2>Independence</h2>
<p>Playlist Submission is not affiliated with, or endorsed by, Spotify. Listening happens through links that members provide and optional official embeds. A playlist can receive submissions only after its owner passes a manual ownership check. The check is not an endorsement by Spotify.</p>
<h2>Get in touch</h2>
<p>Questions, corrections and reports go to the <Link href="/contact">contact page</Link>.</p>
</LegalPage>}
