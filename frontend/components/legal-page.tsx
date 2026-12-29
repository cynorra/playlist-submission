import PublicHeader from "./public-header";
import PublicFooter from "./public-footer";
export default function LegalPage({title,updated,children}:{title:string;updated?:string;children:React.ReactNode}){return <><PublicHeader/><main className="article-shell"><article><h1>{title}</h1>{updated&&<p>Last updated {updated}</p>}{children}</article></main><PublicFooter/></>}
export function SupportEmail(){const email=process.env.PUBLIC_SUPPORT_EMAIL?.trim();return !!email&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)?<a href={"mailto:"+email}>{email}</a>:<span role="status">(support address not configured yet)</span>}
