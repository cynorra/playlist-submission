import PublicHeader from "../../../components/public-header";
import PublicFooter from "../../../components/public-footer";
import Link from "next/link";
import AdsScript from "../../../components/ads";
import {notFound} from "next/navigation";
import {publishedGuides} from "../../../server/guide-schedule";
import {worksheets} from "../../../server/content.generated";
import {renderGuide} from "../../../server/guide-render";
import {canonical,origin} from "../../../server/canonical";
import GuideWorksheet from "../../../components/guide-worksheet";
import GuideTool from "../../../components/guide-tool";
import {guideImages} from "../../../components/guide-images";

type Props = {params: Promise<{slug: string}>};
export const dynamic = "force-dynamic";

async function getGuide({params}: Props) {
  const {slug} = await params;
  const live = publishedGuides();
  return {guide: live.find(g => g.slug === slug) ?? notFound(), live};
}

export async function generateMetadata(props: Props) {
  const {guide: g} = await getGuide(props);
  return {
    title: {absolute: g.title.length <= 38 ? g.title + " | Playlist Submission" : g.title},
    description: g.summary,
    ...canonical("/guides/" + g.slug),
    openGraph: {type: "article", title: g.title, description: g.summary, siteName: "Playlist Submission", images: [{url: "/images/guides/" + g.slug + ".jpg", width: 1200, height: 675, alt: guideImages[g.slug].alt}], ...(g.published ? {publishedTime: g.published} : {})}
  };
}

export default async function Page(props: Props) {
  const {guide: g, live} = await getGuide(props);
  const slugs = new Set(live.map(item => item.slug));
  const body = await renderGuide(g.slug, slugs);
  const template = body.after === null ? null : worksheets[g.slug];
  const base = origin();
  const url = base ? base + "/guides/" + g.slug : undefined;
  const publisher = {"@type": "Organization", name: "Playlist Submission", ...(base ? {url: base} : {})};
  const schema = [{
    "@context": "https://schema.org",
    "@type": "Article",
    headline: g.title,
    description: g.summary,
    articleSection: g.category,
    inLanguage: "en",
    wordCount: body.words,
    author: publisher,
    editor: {"@type": "Person", name: "Eren Şimşir", ...(base ? {url: base + "/about"} : {})},
    publisher,
    mainEntityOfPage: url,
    ...(base ? {image: base + "/images/guides/" + g.slug + ".jpg"} : {}),
    ...(g.published ? {datePublished: g.published, dateModified: g.published} : {}),
    citation: body.citations
  }, ...(base ? [{
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [["Home", base], ["Guides", base + "/guides"], [g.title, url]].map(([name, item], i) => ({"@type": "ListItem", position: i + 1, name, item}))
  }] : [])];
  const photo = guideImages[g.slug];
  const related = g.related.flatMap(slug => live.filter(item => item.slug === slug));
  return <>
    <PublicHeader/>
    <main className="article-shell guide-story">
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(schema).replace(/</g, "\\u003c")}}/>
      <Link prefetch={false} href="/guides">← All guides</Link>
      <article>
        <h1>{g.title}</h1>
        <p className="guide-meta">{g.category} · Edited by <Link href="/about">Eren Şimşir</Link>{g.published && <> · <time dateTime={g.published}>{new Date(g.published + "T00:00:00Z").toLocaleDateString("en-US", {dateStyle: "long", timeZone: "UTC"})}</time></>}</p>
        <figure className="guide-photo">
          <img src={"/images/guides/" + g.slug + ".jpg"} alt={photo.alt} width={1200} height={675} fetchPriority="high"/>
          <figcaption>Photo: <a href={photo.source} target="_blank" rel="noopener noreferrer">{photo.credit} / Pexels</a></figcaption>
        </figure>
        <div className="guide-body" dangerouslySetInnerHTML={{__html: body.before}}/>
        <GuideTool key={g.slug} slug={g.slug}/>
        {template !== null && <>
          <h2>{template.split(/\r?\n/)[0].replace(/^Playlist Submission \| /, "")}</h2>
          <GuideWorksheet key={g.slug} slug={g.slug} template={template}/>
          <p><a href={"/worksheets/" + g.slug + ".txt"} download>Download a blank copy (.txt)</a></p>
          <div className="guide-body" dangerouslySetInnerHTML={{__html: body.after!}}/>
        </>}
        <p className="guide-meta">Spotted an error? <Link href="/contact">Send a correction</Link>. See our <Link href="/editorial-policy">editorial policy</Link>.</p>
      </article>
      {related.length > 0 && <nav aria-label="Related guides">
        <h2>Read next</h2>
        {related.map(item => <Link prefetch={false} key={item.slug} href={"/guides/" + item.slug}>{item.title} →</Link>)}
      </nav>}
    </main>
    <PublicFooter/>
    <AdsScript/>
  </>;
}
