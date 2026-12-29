import Link from "next/link";
import {AudioLines,ArrowUpRight} from "lucide-react";
import ThemeControl from "./theme-control";
export default function PublicHeader(){return <header className="public-header"><Link prefetch={false} href="/" className="brand"><span className="brand-icon"><AudioLines size={22}/></span><span>playlist<span className="brand-green">submission</span></span></Link><nav aria-label="Public navigation"><Link prefetch={false} href="/playlists">Explore</Link><Link prefetch={false} href="/guides">Guides</Link><Link prefetch={false} href="/edits">Edits</Link><ThemeControl/><Link prefetch={false} className="primary compact" href="/join">Join free <ArrowUpRight size={15}/></Link></nav></header>}
