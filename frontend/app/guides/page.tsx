import {canonical} from "../../server/canonical";
import PublicHeader from "../../components/public-header";
import PublicFooter from "../../components/public-footer";
import Link from "next/link";
import AdsScript from "../../components/ads";
import {topics} from "../../components/editorial";
import {publishedGuides} from "../../server/guide-schedule";
import {guideListSchema,jsonLd} from "../../server/structured-data";

export const dynamic = "force-dynamic";
export const metadata = {
  ...canonical("/guides"),
  title: "Playlist submission and release guides",
  description: "Plan a release, write a playlist pitch, read your Spotify numbers, review submissions and sequence songs, with worked examples."
};

const anchor = (topic: string) => topic.toLowerCase().replaceAll(" ", "-");

export default function Page() {
  const live = publishedGuides();
  const shown = topics.filter(topic => live.some(g => g.category === topic));
  const schema = guideListSchema(live);
  return <>
    {schema && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(schema)}/>}
    <PublicHeader/>
    <main className="article-shell guide-index">
      <h1>Field notes for independent music</h1>
      <p>Guides for artists preparing a release and curators shaping a listening experience. Each one works through a single question with examples you can copy or check.</p>
      <nav className="guide-topics" aria-label="Guide topics">
        {shown.map(topic => <a href={"#" + anchor(topic)} key={topic}>{topic}</a>)}
      </nav>
      {shown.map(topic => <section key={topic} id={anchor(topic)}>
        <h2>{topic}</h2>
        {live.filter(g => g.category === topic).map((guide, i) =>
        <Link key={guide.slug} className="guide-entry" href={"/guides/" + guide.slug} prefetch={false}>
          <span aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
          <div><h3>{guide.title}</h3><p>{guide.summary}</p></div>
          <span aria-hidden="true">↗</span>
        </Link>
        )}
      </section>)}
      <p><Link href="/tools">Open the release checklist tool →</Link></p>
    </main>
    <PublicFooter/>
    <AdsScript/>
  </>;
}
