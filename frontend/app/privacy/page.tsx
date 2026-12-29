import Link from "next/link";
import {canonical} from "../../server/canonical";
import LegalPage,{SupportEmail} from "../../components/legal-page";

export const dynamic="force-dynamic";
export const metadata={...canonical("/privacy"),title:"Privacy policy",description:"What Playlist Submission collects, why, who processes it, how cookies and advertising work and how to export or delete your data."};

export default function Page(){return <LegalPage title="Privacy policy" updated="December 2026">
<p>This policy explains what happens to personal information when you visit Playlist Submission, a service operated by Cynora, or use an account. For any question or request, write to <SupportEmail/>.</p>
<h2>What we collect</h2>
<ul>
<li><strong>Account:</strong> username, email address and sign-in credentials. Passwords are handled by Firebase Authentication; we do not store them.</li>
<li><strong>Profile and listings:</strong> display name, bio, genres, country, playlist and track links and descriptions.</li>
<li><strong>Activity:</strong> submissions, decisions, feedback, messages, saved items, follows, notifications, reports and ownership-verification evidence; and, if you use sharing points, your video links, points, featured spots, who invited you, your song ratings and contest placings (shown publicly with your videos). An invite code is kept in your browser until you send a first video. Your username, points total and featured spots are shown publicly.</li>
<li><strong>Security data:</strong> short-lived counters used to limit abusive request rates, and server logs kept by our hosting provider.</li>
</ul>
<h2>Why we use it</h2>
<p>To run your account and the features you ask for, to keep the service secure, to review reports and to answer you. We do not sell personal information.</p>
<h2>What others can see</h2>
<p>Public profiles, playlists and tracks you choose to make discoverable are visible to anyone and may be indexed by search engines. Submissions and messages are visible to the people involved. Moderators see what they need to handle a report or a verification.</p>
<h2>Cookies and local storage</h2>
<p>We use two essential cookies: one keeps you signed in and one protects forms against cross-site requests. Your light or dark theme choice is stored in your browser. Worksheet notes on guide pages stay in the open tab and are not sent to us.</p>
<h2>Advertising</h2>
<p>Playlist Submission may show advertising from Google AdSense on public content pages. When advertising is active, third-party vendors, including Google, use cookies to serve ads based on your earlier visits to this and other websites. Google's advertising cookies enable it and its partners to serve ads based on those visits. You can turn off personalised advertising in <a href="https://adssettings.google.com/">Google Ads Settings</a>, or opt out of some third-party cookies at <a href="https://www.aboutads.info/">aboutads.info</a>. See <a href="https://policies.google.com/technologies/partner-sites">how Google uses information from sites that use its services</a>. Where the law requires consent, for example in the European Economic Area, the United Kingdom and Switzerland, you are asked before advertising cookies are used and can change your choice.</p>
<h2>Service providers</h2>
<p>Google Firebase (authentication and database) processes account and marketplace data, and our hosting provider serves the site. These providers may process data in the United States and other countries. Opening a Spotify link or loading the optional player is an interaction with Spotify under its own privacy policy.</p>
<h2>How long we keep it</h2>
<p>Account data is kept while your account exists. Deleting your account removes your profile, listings, submissions, conversations, collections, smart links and the reports you filed from the application database. A record of moderation decisions may be kept to handle disputes and repeat abuse. Copies held in provider logs expire on the provider's schedule.</p>
<h2>Your choices and rights</h2>
<p>Profile lets you edit your details, download your data as JSON and permanently delete your account. Depending on where you live, you may also have rights to access, correct, erase, restrict or object to processing, to portability and to complain to your data protection authority. Write to us and we will respond within the time your law requires.</p>
<h2>Children</h2>
<p>Playlist Submission is not intended for anyone under 16.</p>
<h2>Changes</h2>
<p>We update the date above when this policy changes. See also the <Link href="/terms">terms of use</Link>.</p>
</LegalPage>}
