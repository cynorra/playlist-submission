#!/usr/bin/env bash
# Run by the operator. Sends the newest downloaded Firebase service key to the Cloudflare worker
# as an encrypted secret, then deletes the downloaded file. The key is never printed.
set -euo pipefail
file="$(ls -t "$HOME"/Downloads/playlistbridge-music-firebase-adminsdk-*.json 2>/dev/null | head -1 || true)"
if [ -z "$file" ]; then
  echo "Anahtar dosyasi Downloads klasorunde yok. Firebase sayfasinda 'Generate new private key' ile indir."
  exit 1
fi
wrangler="$HOME/AppData/Local/Temp/pb-cf/node_modules/wrangler/bin/wrangler.js"
[ -f "$wrangler" ] || { echo "Once scripts/deploy-cloudflare.sh calistirilmali."; exit 1; }
node "$wrangler" secret put FIREBASE_SERVICE_ACCOUNT_JSON --name playlistbridge < "$file"
rm -f "$file"
echo "Anahtar Cloudflare'e eklendi, indirilen dosya silindi."
