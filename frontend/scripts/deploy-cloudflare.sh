#!/usr/bin/env bash
# Build on C: (D: is exFAT) and publish to Cloudflare Workers. Needs `npx wrangler login` once.
# Public settings live in wrangler.jsonc; the build needs the same values, so they are read from it.
set -euo pipefail
src="$(cd "$(dirname "$0")/.." && pwd)"
work="${PB_BUILD_DIR:-$HOME/AppData/Local/Temp/pb-cf}"
mkdir -p "$work"
cd "$src"
rm -rf "$work/app" "$work/components" "$work/server" "$work/content" "$work/public" "$work/worker.ts" "$work/.open-next"
tar --exclude=node_modules --exclude=.next --exclude=.env.local --exclude=.dev.vars --exclude=test-results --exclude=playwright-report -cf - . | tar -xf - -C "$work"
cd "$work"
rm -f .dev.vars
npm ci --no-audit --no-fund
var(){ sed -n "s/^ *\"$1\": *\"\([^\"]*\)\".*/\1/p" wrangler.jsonc; }
export PUBLIC_URL="$(var PUBLIC_URL)" ADSENSE_CLIENT="$(var ADSENSE_CLIENT)" GUIDES_LAUNCH_DATE="$(var GUIDES_LAUNCH_DATE)" PUBLIC_SUPPORT_EMAIL="$(var PUBLIC_SUPPORT_EMAIL)"
npm run cf:build
npx wrangler deploy
