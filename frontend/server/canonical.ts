export function origin() {
  return process.env.PUBLIC_URL?.trim().replace(/\/+$/, "") || "";
}
export function canonical(path: string) {
  const base = origin();
  return base ? {alternates: {canonical: base + (path === "/" ? "" : path), types: {"application/rss+xml": "/feed.xml"}}} : {};
}
