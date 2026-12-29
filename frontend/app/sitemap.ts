import type {MetadataRoute} from "next";
import {sitemapEntries} from "../server/sitemap-entries";
export const dynamic="force-dynamic";
export default function sitemap():Promise<MetadataRoute.Sitemap>{return sitemapEntries()}
