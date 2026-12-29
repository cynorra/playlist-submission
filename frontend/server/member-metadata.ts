import type {Metadata} from "next";
import type {Meta} from "../components/member-views";
export function toMetadata(m:Meta):Metadata{
 const base=process.env.PUBLIC_URL?.replace(/\/+$/,"");
 return {title:m.title,description:m.description,robots:{index:m.index,follow:m.follow},...(base&&m.path?{alternates:{canonical:base+m.path}}:{})};
}
