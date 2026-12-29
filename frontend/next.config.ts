import type { NextConfig } from "next";
const api=process.env.BACKEND_URL || "http://127.0.0.1:8000";
// The temporary *.workers.dev address must never be indexed.
const noindex=process.env.PUBLIC_URL?.includes(".workers.dev")?[{key:"X-Robots-Tag",value:"noindex"}]:[];
const config:NextConfig={output:"standalone",skipTrailingSlashRedirect:true,async rewrites(){return process.env.BACKEND_PROVIDER==="django"?{beforeFiles:[{source:"/api/:path*",destination:api+"/api/:path*/"}],afterFiles:[],fallback:[]}:[]},async headers(){return [{source:"/:path*",headers:[{key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},{key:"X-Content-Type-Options",value:"nosniff"},{key:"X-Frame-Options",value:"DENY"},{key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=()"},...noindex]},{source:"/auth-action",headers:[{key:"Referrer-Policy",value:"no-referrer"}]}]}};
config.outputFileTracingRoot = process.cwd();
export default config;
