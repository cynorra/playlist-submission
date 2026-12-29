import type {Metadata} from "next";
import "./globals.css";
import "@fontsource-variable/manrope";
import "@fontsource-variable/space-grotesk";
const base=process.env.PUBLIC_URL?.trim().replace(/\/+$/,"");
const adClient=process.env.ADSENSE_CLIENT?.trim();
export const metadata:Metadata={...(base?{metadataBase:new URL(base)}:{}),applicationName:"Playlist Submission",openGraph:{siteName:"Playlist Submission",type:"website",images:["/opengraph-image"]},twitter:{card:"summary_large_image"},...(adClient?{other:{"google-adsense-account":adClient}}:{}),alternates:{types:{"application/rss+xml":"/feed.xml"}},title:{default:"Free Playlist Submission to Curators | Playlist Submission",template:"%s | Playlist Submission"},description:"Free playlist submission and music promotion for independent artists. Pitch your track to Spotify playlist curators. No paid placements or guaranteed streams."};
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="en" suppressHydrationWarning><body><script dangerouslySetInnerHTML={{__html:`try{document.documentElement.dataset.theme=localStorage.getItem("pb-theme")==="light"?"light":"dark"}catch{}`}}/>{children}</body></html>}
