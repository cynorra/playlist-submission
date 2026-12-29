#!/usr/bin/env bash
# Run from repository root through Firebase emulators:exec. Never use a real project.
set -euo pipefail
export FIREBASE_PROJECT_ID=demo-playlistbridge FIREBASE_WEB_API_KEY=fake-api-key
export FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8085
export GUIDES_LAUNCH_DATE=2026-12-01 PB_ALLOW_EMULATORS=1 PUBLIC_URL=http://127.0.0.1:3000 REQUIRE_VERIFIED_EMAIL=0
cd "$(dirname "$0")/../frontend"
cp -r .next/static .next/standalone/.next/
cp -r public .next/standalone/
HOSTNAME=127.0.0.1 PORT=3000 node .next/standalone/server.js &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
for i in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:3000/api/session/ >/dev/null; then break; fi
  sleep 1
done
curl -fsS http://127.0.0.1:3000/api/session/ >/dev/null
npm run test:e2e -- --grep-invert "production-style email gate"
kill "$server"
wait "$server" || true
export REQUIRE_VERIFIED_EMAIL=1
HOSTNAME=127.0.0.1 PORT=3000 node .next/standalone/server.js &
server=$!
for i in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:3000/api/session/ >/dev/null; then break; fi
  sleep 1
done
npm run test:e2e -- tests/firebase-gate.spec.ts
