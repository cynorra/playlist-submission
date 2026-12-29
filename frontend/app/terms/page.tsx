import Link from "next/link";
import {canonical} from "../../server/canonical";
import LegalPage,{SupportEmail} from "../../components/legal-page";

export const dynamic="force-dynamic";
export const metadata={...canonical("/terms"),title:"Terms of use",description:"The rules for using Playlist Submission: who can join, what you may publish, how curators decide, moderation and limits of the service."};

export default function Page(){return <LegalPage title="Terms of use" updated="December 2026">
<p>Playlist Submission is operated by Cynora. By using it you agree to these terms. If you do not agree, do not use the service.</p>
<h2>The service</h2>
<p>Playlist Submission provides a directory and messaging tools for independent artists and playlist curators, free of charge. It is not affiliated with Spotify and does not promise playlist inclusion, streams, followers or commercial results.</p>
<h2>Your account</h2>
<p>You must be at least 16. Give accurate information, keep your password private and tell us if you think someone else is using your account. You are responsible for what happens under it.</p>
<h2>What you publish</h2>
<p>You keep your rights in what you post. You allow us to store and display it as needed to run the service. Only publish links, text and evidence you are entitled to share.</p>
<h2>Not allowed</h2>
<ul><li>Asking for or offering payment for placement or review.</li><li>Artificial streaming, bots, or trading follows, streams, likes or placements.</li><li>Impersonation, harassment, spam or scraping the service.</li><li>Uploading unlawful or infringing content, or attempting to break security.</li></ul>
<p>The <Link href="/community">community rules</Link> form part of these terms.</p>
<h2>Sharing points</h2>
<p>Members can make short videos with a featured track and earn points after a moderator checks the link. Points have no cash value, cannot be sold or transferred, and only buy a temporary spot on the <Link href="/edits">Edits page</Link>. They never buy a playlist place, a curator review, streams or followers. Every video must say that it is part of a sharing campaign, for example with #ad, and follow the rules of the platform it is posted on. Featuring a track means you control it and allow members to use it in those videos. The weekly edit contest is free to enter. Winners are chosen by the site team on the quality of the edit, not on view counts, and receive visibility on this site only: there is no money or goods prize. Invite points are given once, when the invited person’s first video is approved; inviting your own extra accounts is not allowed. Rating songs earns no points. We may reject a video, remove points earned by breaking these rules or end the programme.</p>
<h2>Curator decisions</h2>
<p>Curators keep full editorial control. An acceptance records a decision; it does not add music to a playlist automatically, and it can be followed or changed only by the curator on Spotify.</p>
<h2>Moderation</h2>
<p>We may hide listings, limit features or close accounts that break these terms. If you think a decision was wrong, write to <SupportEmail/>.</p>
<h2>Availability and liability</h2>
<p>The service is provided as it is, without a guarantee that it will always be available or free of errors. To the extent the law allows, we are not liable for indirect or consequential loss, or for arrangements members make with each other or with third parties. Nothing here limits rights that consumer law does not allow to be limited.</p>
<h2>Ending and changes</h2>
<p>You can delete your account at any time in Profile. We may change these terms; the date above shows the latest version.</p>
</LegalPage>}
