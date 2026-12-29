# PlaylistBridge — editorial design system

- **Identity:** original independent-music editorial experience, not a Spotify skin. Dark ink/plum surfaces with lime accents; warm ivory alternative for light mode.
- **Type:** self-hosted Manrope Variable for readable UI and Space Grotesk Variable for expressive branding/section headings. Font packages include their license notices.
- **Layout:** persistent grouped desktop sidebar, top search, compact toolbar; mobile drawer and bottom navigation. Five viewport widths checked (320, 390, 768, 1024 and 1440 px).
- **Artwork:** original generated editorial portrait created for this release, served locally as optimized WebP (about 107 KiB). Used as decorative homepage/auth artwork. Genre motifs are abstract decorative CSS artwork, not Spotify covers or fabricated listings.
- **Interaction:** functional search, genre selection, filter reset, shareable playlist detail, explicit playback embed, persistent dark/light preference, keyboard focus styles, skip link, keyboard dismissal of drawer/modal and modal focus restoration. Motion is restrained; reduced-motion preference is respected.
- **Content:** no fabricated users, popularity or stream promises. Empty states and real database-derived metrics remain intentional.
- **Performance:** self-hosted image and fonts, no speculative Link prefetch (to avoid excess anonymous API requests), Spotify embed loads only on explicit request in the workspace.
- **Scope:** UI design system and testing are implemented; this is not a certification of accessibility, performance scores or published production readiness.

## Where to edit
- `frontend/app/globals.css`: tokens, responsive layout, state styles and page-level visual rules.
- `frontend/components/workspace.tsx`: application navigation and core views.
- `frontend/components/artwork.tsx`: decorative genre/listing motifs.
- `frontend/components/public-header.tsx`, `theme-control.tsx`: public navigation and theme controls.
- `frontend/public/art/independent-sound.webp`: editorial photograph.
- `frontend/tests/premium-ui.spec.ts`: browser regression checks.
