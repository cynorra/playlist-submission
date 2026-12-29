# PlaylistBridge V5 — Firebase setup

Firebase is the default backend. Next.js server route handlers implement the marketplace
API using Firebase Admin SDK, Firebase Authentication and Cloud Firestore. No Django,
PostgreSQL, Redis, Celery, Spotify API, scraping, or payment provider is required.
The Django implementation remains as an optional legacy backend; it has a separate database.
This release does not migrate existing Django data.

## 1. Firebase console
1. Create a Firebase project. Register a web app and copy the web API key.
2. Authentication → Sign-in method: enable Email/Password.
3. Authentication → Settings → Authorized domains: add your real HTTPS domain.
4. Cloud Firestore → Create database (Native mode, production rules). Pick the region
   near your primary audience and your Next.js server. Database ID: `(default)`.
5. Deploy the supplied rules and index configuration from the repository root:
   ```bash
   npx firebase-tools login
   npx firebase-tools deploy --only firestore:rules,firestore:indexes --project YOUR_PROJECT_ID
   ```
   Wait for composite indexes to finish building before accepting live traffic.
   Direct Firestore access is deliberately denied for every browser, even authenticated
   browsers. The server uses Admin SDK and enforces object-level access.
   The unused Storage service is not required; if enabled, deploy storage.rules as well.
6. Set a password-policy minimum of 8 characters or stronger and configure email
   templates, sender identity and email enumeration protection where available.
   The built-in Firebase email verification and password-reset links work by default.
   Optionally set the Firebase Auth email template custom action URL to
   `https://YOUR_DOMAIN/auth-action` (supports verifyEmail and resetPassword).

## 2. Server identity and environment
Keep service credentials only on the trusted Node server. On Google Cloud, use Application
Default Credentials (ADC) with an attached service identity. Grant necessary Firestore
read/write and Firebase Authentication administrative permissions, and permission to sign
custom tokens (Service Account Token Creator on the signing account if required).
Do not grant project Owner/Editor just to make the application work.
For a traditional VPS, use a minimally privileged dedicated service account JSON
file outside the public tree; set GOOGLE_APPLICATION_CREDENTIALS to its absolute path.
Alternatively inject FIREBASE_SERVICE_ACCOUNT_JSON via the hosting secret store.
Never add it to NEXT_PUBLIC variables or commit it.

Copy `frontend/.env.firebase.example` to `frontend/.env.firebase` for Docker,
or `frontend/.env.local` for native Next.js, and fill:

```env
PUBLIC_URL=https://YOUR_DOMAIN
FIREBASE_PROJECT_ID=YOUR_PROJECT_ID
FIREBASE_WEB_API_KEY=YOUR_WEB_API_KEY
REQUIRE_VERIFIED_EMAIL=1
PB_TRUST_PROXY=0
PUBLIC_SUPPORT_EMAIL=your-real-support-email
```

Use a final trusted proxy that replaces the forwarding header before setting
PB_TRUST_PROXY=1. Otherwise unauthenticated rate limits share a conservative bucket.
Production requires HTTPS. Do not set emulator variables in production.
Firebase API keys identify the project, while Admin credentials are confidential.
Use Google Cloud API key restrictions compatible with Firebase Authentication.
No test credentials or production data are supplied in this repository.

## 3. Launch
Node 24 and npm are used by the packaged Dockerfile and CI.
```bash
cd frontend
npm ci
npm run typecheck
npm run build
npm start
```
For a standalone deployment use the Dockerfile or copy `.next/static` and `public`
into the standalone output and run `node .next/standalone/server.js`.
Docker: `docker compose --env-file frontend/.env.firebase -f compose.firebase.yaml up --build -d` from the root.
Bind the service to an HTTPS reverse proxy with matching PUBLIC_URL.
A static-only hosting service cannot execute these server routes.
Cloud Run, a Node-capable host or Firebase App Hosting can host the Next.js server;
configure environment variables, credentials, domain and billing on your provider.
Do not expose Firestore or credentials to the browser.

## 4. Administrator
Register a regular account, verify its email, then from frontend with ADC configured:
```bash
node --env-file=.env.local scripts/set-admin.mjs you@example.com grant
```
The script accepts grant/revoke. Visit /moderation.
Admin permissions derive from the Auth custom claim, never an editable profile field.
Moderation decisions are audited. Verify ownership manually: never treat an ordinary
Spotify URL as proof. Keep a human operator available for reports and appeals.

## 5. Local integration / browser tests
From repository root:
```bash
cd frontend && npm ci && npm run typecheck && npm run build
npx playwright install --with-deps chromium
cd ..
npx --yes firebase-tools@14.19.0 emulators:exec --only auth,firestore --project demo-playlistbridge 'bash scripts/test-firebase.sh'
```
This pinned test CLI uses Java 21; newer Firebase CLI versions may require newer Java.
The isolated demo project creates ephemeral test users and test listings only;
production defaults require verified email. Tests use verification bypass only for
non-email flows and explicitly exercise actual emulator OOB verification/reset codes.
Never run automated tests against a production database.

## 6. Operational limits / pre-launch checks
- Firestore stores actual submissions, reviews, notifications, moderation and statistics.
  No synthetic marketplace metrics, no Spotify-stream promises, no automatic placements.
- Full-text/filtered matching currently scans the newest 500 eligible documents. Browse
  is paginated (24/page, capped at 200 pages); larger installations should add cursor
  pagination and a consented search index. Sitemap includes up to 1,000 newest public
  listings per type (rich descriptions only for listing details).
- Favorites/following show up to 100 latest entries; contacts derive from up to 500
  submissions; inbox notifications show the newest 100, mark-read handles 500 at a time.
- In-app notifications are implemented. Optional email activity notifications and Google
  OAuth are disabled in Firebase mode, not presented as working integrations.
- Expired rate-limit counters are deleted by the application (TTL needs billing); usage may
  require billing. Check current Firebase quotas and costs, configure budget alerts,
  API abuse controls, backups and monitoring. Do not assume free unlimited production use.
- Password recovery mail delivery, custom domain, deployed indexes, real IAM,
  provider billing, email deliverability, ad approval and actual live scale are
  project-specific and must be validated on your own project before commercial launch.
- No automatic live Spotify account ownership validation, streaming statistics or
  external music-data collection. Official Spotify embeds are opt-in.
- Account deletion performs multi-batch cleanup; run operational checks for failed
  deletions/orphan Auth records. Backups/retention must respect your actual privacy policy.
- Data safety: restrict service-account permissions, protect logging, test restore
  procedures, set a privacy contact and human moderation response procedure.
