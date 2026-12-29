// Loaded only on public content pages, and only once ADSENSE_CLIENT is configured.
export default function AdsScript(){const client=process.env.ADSENSE_CLIENT?.trim();return client&&/^ca-pub-\d{10,20}$/.test(client)?<script async src={"https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client="+client} crossOrigin="anonymous"/>:null}
