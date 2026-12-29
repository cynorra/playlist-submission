# PlaylistBridge v5.0 — Firebase Edition

A two-sided English-language music marketplace for independent artists and playlist curators. No Spotify developer credentials, scraping, paid placement or guaranteed streams. Database starts empty. Art motifs are decorative, not actual playlists.

## Default: Firebase backend

**Start with [FIREBASE_SETUP.md](FIREBASE_SETUP.md).** Firebase Authentication and Cloud Firestore are the preferred backend. Next.js runs the API server; server-only credentials, Firestore rules and indexes are included. Copy the Firebase environment example and connect your own project. The Firebase-specific test and deployment commands are documented there. The existing UI and Spotify link/official embed workflows are preserved.

## Optional legacy backend: Docker Compose

Requires Docker Engine and Compose v2. The local stack contains PostgreSQL, Redis, Django/DRF, Celery, Next.js and Nginx. Copy local-only settings:

```sh
cp .env.example .env
docker compose up --build
docker compose exec backend python manage.py createsuperuser
```

Open http://localhost:8080 (admin: http://localhost:8080/admin/).
The local email backend writes verification and password-recovery links to the backend console. This is for development only: do not use console emails on a shared or public deployment. Local verification is optional by default; set REQUIRE_VERIFIED_EMAIL=1 to test the gated workflow. No accounts or fake playlists are seeded.

Without Docker (SQLite for local development only):

```sh
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.lock
cd backend
export DEBUG=1
export CSRF_TRUSTED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
python manage.py migrate
python manage.py runserver
# In another terminal, from the project:
cd frontend
npm ci
BACKEND_PROVIDER=django npm run dev
```

The Next.js development URL is http://localhost:3000. For canonical/sitemap URLs configure PUBLIC_URL at build and runtime.

## Upgrading from v1

Back up the database before changing anything. Apply migrations 0002 and 0003 using `python manage.py migrate`. They add new tables and preserve existing accounts, playlists and submissions. Existing accounts are not magically verified; they must confirm their existing email before gated actions on a production deployment. An existing duplicate email can be verified by only one account; an administrator must handle account ownership disputes. The first release archive remains unchanged.

## User workflows

- Registration, login, Artist Studio and Curator Studio. Enable both roles from Profile.
- Curators add a canonical Spotify playlist URL, genre, mood, language, audience country and submission status. Artists add their Spotify tracks and opt into public discovery. Search and filter by genre, country, language, mood, accepting status and owner verification. Matching compares user-entered genres, not Spotify data.
- Pitch a track. Curators accept/decline with feedback; artists can withdraw a pending submission. An acceptance records the editorial decision; the curator manually adds the song on Spotify. Placement is never guaranteed.
- Save playlists, organize private collections, follow creators, message existing submission contacts and read notifications. Studio and inbox listing pagination and status filters are included.
- Profile > Account security: send a verification email, confirm from the received link, request password recovery from login, download JSON data or delete your account after password confirmation. Firebase manages email action token expiry; the legacy Django provider uses 24-hour verification and one-hour reset tokens. Existing messages and submission rows associated with a deleted account are removed from the primary database. Backups require a defined retention policy.
- Smart links & EPK: create a branded release page with allowlisted streaming-service links, choose public/draft status, copy its public URL and download a printable HTML press kit using public artist profile data. Local checklist and bio tools remain available. EPK contains no unverified metrics, photos or press claims.
- Manual curator verification: staff inspect evidence then approve/reject in Firebase /moderation (or Django admin in legacy mode). For moderation, resolve reports and hide listings or smart links. This is not Spotify ownership verification.

## Legacy Django production deployment (separate HTTPS configuration)

The supplied production Compose stack uses Caddy automatic TLS in place of local Nginx. It has not been executed in this environment. Set DNS A/AAAA records for your actual domain; make ports 80/443 available. Do not reuse the sample secrets.

```sh
cp .env.production.example .env.production
# Set the real DOMAIN/PUBLIC_URL, allowed hosts, CSRF origin,
# strong SECRET_KEY, database password and SMTP credentials.
docker compose --env-file .env.production -f compose.production.yaml up -d --build
docker compose --env-file .env.production -f compose.production.yaml exec backend python manage.py createsuperuser
```

The backend refuses production startup without HTTPS origin, configured SMTP, Redis, PostgreSQL and a sufficiently strong application secret. Only the gateway publishes ports. Caddy should be the sole trusted proxy (default production TRUSTED_PROXY_COUNT=1). If another proxy is placed in front, configure trusted headers and proxy count deliberately.

Before opening to users: verify migrations, database backups and restore, TLS, email deliverability, rate limits, admin access, abuse handling, uptime, logs and privacy/retention obligations. Add monitoring and alerts. Keep both .env files private.

### Optional Google sign-in

Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET only if you have a Google OAuth Web application configured. Register the exact redirect URI `<PUBLIC_URL>/api/auth/google/callback/` (e.g. `https://your-domain.example/api/auth/google/callback/`). When both credentials are absent, the button and API routes are disabled. Authlib uses OIDC ID-token validation, state, nonce and PKCE. The app stores the Google subject and verified email, never provider access tokens. It will not silently link an existing password account by email. Google-only users can set a local password using the verified email recovery flow to enable password-confirmed export or deletion. Real provider credentials and live callback verification are required before enabling.

## Search and content

Public directory cards are initially rendered server-side and link to public listing pages. Canonical URLs, robots, three independent music guide pages and a dynamic sitemap are included. Sitemap excludes hidden/private listings and thin detail pages (description or biography threshold 160 characters). The sitemap limits each entity class to the latest 5,000 eligible rows; shard sitemaps for larger scale. No index or advertising approval is promised. No advertising code or user tracking is enabled.

## Verification

```sh
cd backend
DEBUG=1 ../.venv/bin/python manage.py test bridge
DEBUG=1 ../.venv/bin/python manage.py makemigrations --check --dry-run
cd ../frontend
npm ci
npm run typecheck
npm run build
npx playwright install chromium
# Run the local backend/frontend before E2E
npm run test:e2e
```

Never run browser tests against public production data. Their account names and Spotify IDs are synthetic. The test database is not included. CHROMIUM_PATH may point to an installed compatible Chromium. See QA_REPORT.md. CI includes SQLite/backend/E2E and a separate PostgreSQL/Redis/Celery runner; GitHub Actions has not been executed here.

## Remaining launch work

- Real SMTP & Google provider setup and testing, production Docker/PostgreSQL/Redis/Celery/TLS validation, load test, monitoring/backup verification, accessibility and penetration testing.
- Finalize legal pages with real operator identity, support contact, retention, applicable privacy and terms. Install consent tooling only if required by the deployed advertising and analytics model. Actual AdSense approval and Lighthouse targets are not verified.
- Add additional editorial content based on genuine curator/user research, moderation for message abuse and more comprehensive user blocking, a resilient asynchronous mail queue, full-text search/relevance tuning and contact directory pagination. Favorites, following and notifications currently use capped lists (100); matching remains deterministic genre filtering. Email recovery requires a verified email; no automatic merge of duplicate historical accounts.
- Currency/payment subscriptions, release calendar and broad social community feed are not implemented. They remain secondary to the playlist marketplace.

## v3.0 design and upgrade

The UI now uses a unified editorial music design across public and private workflows. See DESIGN_SYSTEM.md for visual rules, responsive behavior, and asset details. No new backend migrations are required for the v2 to v3 upgrade. Rebuild the frontend image so it includes the optimized public artwork. Keep the existing PostgreSQL data volume and production secrets. Do not copy the local test database into production.

## v4 design engineering

V4 adds keyboard command search, swipeable discovery, live submission outcome charts, improved feedback and adapted registry components. See DESIGN.md, DESIGN_TOOLCHAIN.md and frontend/licenses. V3 to V4 requires no Django migrations; rebuild frontend and backend to deploy the new stats response.
