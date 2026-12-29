import Link from "next/link";
const links=[["/about","About"],["/contact","Contact"],["/guides","Guides"],["/editorial-policy","Editorial policy"],["/privacy","Privacy"],["/terms","Terms"],["/community","Community rules"]];
export default function PublicFooter(){return <footer className="public-footer"><nav aria-label="Site information">{links.map(([href,label])=><Link prefetch={false} key={href} href={href}>{label}</Link>)}</nav><small>© {new Date().getFullYear()} Playlist Submission, operated by Cynora. Not affiliated with, or endorsed by, Spotify.</small></footer>}
