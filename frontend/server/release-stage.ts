import {guides} from "../components/editorial";
// Stage N is what the site looks like N days after launch: 2*(N+1) guides public.
// Used by the Cloudflare worker to pick one of the prebuilt copies of the pages.
export const DAY=86_400_000;
export const LAST_STAGE=Math.ceil(guides.length/2)-1;
export function releaseStage(launchDate:string|undefined,now=Date.now()){
 const launch=launchDate&&/^\d{4}-\d{2}-\d{2}$/.test(launchDate)?Date.parse(launchDate+"T00:00:00Z"):NaN;
 return Number.isNaN(launch)?0:Math.min(LAST_STAGE,Math.max(0,Math.floor((now-launch)/DAY)));
}
