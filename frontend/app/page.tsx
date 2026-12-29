import {canonical} from "../server/canonical";
import AdsScript from "../components/ads";
import Workspace from "../components/workspace";
import {getPublicDirectory} from "../components/public-data";
import {publishedGuides} from "../server/guide-schedule";
import {siteSchema,jsonLd} from "../server/structured-data";
export const dynamic="force-dynamic";
export default async function Home(){const data=await getPublicDirectory("playlists");const schema=siteSchema();return <><link rel="preload" as="image" href="/art/independent-sound.webp" fetchPriority="high"/>{schema&&<script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(schema)}/>}<Workspace initial="home" initialItems={data.results.slice(0,4)} featuredGuides={publishedGuides().slice(0,3)}/><AdsScript/></> }

export const metadata={...canonical("/"),};
