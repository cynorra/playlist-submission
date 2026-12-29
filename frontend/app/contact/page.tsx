import Link from "next/link";
import {canonical} from "../../server/canonical";
import LegalPage,{SupportEmail} from "../../components/legal-page";

export const dynamic="force-dynamic";
export const metadata={...canonical("/contact"),title:"Contact Playlist Submission",description:"How to reach Playlist Submission about your account, privacy requests, listing disputes, moderation and corrections to our guides."};

export default function Page(){return <LegalPage title="Contact Playlist Submission">
<p>Write to <SupportEmail/>. Never send passwords, one-time codes or payment details; we will not ask for them.</p>
<h2>What to include</h2>
<ul>
<li><strong>Account help:</strong> your username and what you were doing when the problem appeared.</li>
<li><strong>Privacy request:</strong> write from the address on your account and say whether you want access, correction or deletion. You can also export or delete your account yourself in Profile.</li>
<li><strong>Listing dispute or rights complaint:</strong> the listing address, what is wrong and why you have the right to raise it.</li>
<li><strong>Correction to a guide:</strong> the page address, the sentence and a source that shows the right information.</li>
</ul>
<h2>Reporting a listing</h2>
<p>The fastest route for an abusive or misleading playlist or track is the report button on the listing itself. Reports are reviewed by a person. See the <Link href="/community">community rules</Link>.</p>
</LegalPage>}
