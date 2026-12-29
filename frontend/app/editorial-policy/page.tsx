import Link from "next/link";
import {canonical} from "../../server/canonical";
import LegalPage from "../../components/legal-page";

export const metadata={...canonical("/editorial-policy"),title:"Editorial policy",description:"How Playlist Submission guides are sourced, how examples are labelled, how money is kept out of them and how to ask for a correction."};

export default function Page(){return <LegalPage title="Editorial policy" updated="December 2026">
<h2>What a guide is for</h2>
<p>Each guide answers one practical question an independent artist or curator is likely to have, with something to copy, compare or check.</p>
<h2>Facts and sources</h2>
<p>Statements about how a platform, standard or law works link to the page they come from, preferably the operator's own documentation. Platforms change their screens and rules, so check the linked page before acting on a deadline or a file specification.</p>
<h2>Examples</h2>
<p>Artists, songs, playlists, messages and numbers used as examples are invented and described that way. They are not case studies, customer stories or measured results.</p>
<h2>Who is responsible</h2>
<p>Eren Şimşir edits the guides. Cynora operates Playlist Submission and is responsible for what they say, including their mistakes.</p>
<h2>Tools inside guides</h2>
<p>The checkers and calculators apply the rules described in the guide around them. They run in your browser. A clean result means none of those rules was broken; it is not an approval by Spotify, a curator or anyone else.</p>
<h2>Money and influence</h2>
<p>Nobody can pay to appear in a guide, and guides do not recommend paid playlist placement. If the site shows advertising, it is kept separate from the text and does not decide what we write.</p>
<h2>Not professional advice</h2>
<p>Guides that touch on copyright or contracts give general information. They are not legal advice.</p>
<h2>Corrections</h2>
<p>Send the page address, the sentence and a supporting source through the <Link href="/contact">contact page</Link>. When a guide is materially wrong, we change it.</p>
</LegalPage>}
