# PlaylistBridge v4 design engineering toolchain

## Actual runtime integrations

| Source | Integrated usage |
|---|---|
| Base UI (@base-ui/react) | Keyboard/focus-aware modal quick search |
| CMDK | Command menu; real directory queries and route navigation |
| Sonner | Workspace operation confirmations |
| Embla Carousel | Swipeable genre navigation, previous/next controls |
| Recharts | Lazy-loaded studio status chart using DB counts, accessible text counts |
| Motion | Existing animations, user reduced-motion provider |
| shadcn/ui | Adapted Skeleton loading placeholder |
| Magic UI | Adapted Blur Fade (decorative hero art only) |
| Motion Primitives | Adapted Animated Group for the short trust row fade |
| React Bits | Adapted SpotlightCard for one artist CTA; coarse-pointer/reduced-motion opt-out |
| Animate UI | Adapted ArrowRight animation variant for primary CTA |
| Cult UI | Small adapted ShiftCard hover movement; no hover-only content |
| Kibo UI | Adapted PillIndicator for listing state |
| Aceternity UI | Research/reference only; original CSS hover outline, no Aceternity source copied due source redistribution uncertainty |

Source-derived components are application-specific, not a component distribution. Original notices for seven registry libraries are in frontend/licenses. React Bits and Animate UI are MIT + Commons Clause; use in this end product, not resell or redistribute the components alone. Other copied sources' MIT notices are retained. Do not remove these notices from the application package.

## Registry sources consulted
- https://ui.shadcn.com/r/styles/new-york/skeleton.json
- https://magicui.design/r/blur-fade.json
- https://motion-primitives.com/c/animated-group.json
- https://reactbits.dev/r/SpotlightCard-TS-TW.json
- https://animate-ui.com/r/icons-arrow-right.json
- https://www.cult-ui.com/r/shift-card.json
- https://www.kibo-ui.com/r/pill.json
- https://ui.aceternity.com/registry/hover-border-gradient.json (inspected only)
- https://ui.aceternity.com/licence (terms; no paid/pro assets)
- https://github.com/birobirobiro/awesome-shadcn-ui (discovery directory, not runtime)

Runtime packages are locked in frontend/package-lock.json. No external registry calls are made by the application itself. No external paid design API is required.

## AI-assisted design and quality workflow
The upstream README/skill guidance for these projects was retrieved and reviewed for design criteria. No unreviewed third-party scripts were executed or installed globally.
- [Impeccable](https://github.com/pbakaus/impeccable): preserve established brand; landing = persuasion, studio = operate; review typography, hierarchy, responsive behavior and unnecessary decoration; inspect rendered pages.
- [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill): prioritize access, touch, performance, consistency, nav, forms and accessible charts. Apply these rules in review; the full upstream local recommendation/search engine was not executed.
- [Vercel Agent Skills](https://github.com/vercel-labs/agent-skills): interface guideline review and real browser regression tests; no claim of a complete official automated audit.
- [Google DESIGN.md](https://github.com/google-labs-code/design.md): project DESIGN.md records semantic tokens and rationale. CSS is the runtime source; no remote Stitch project or hosted generator required.
- [shadcn MCP](https://ui.shadcn.com/docs/mcp): optional editor-time registry tooling; this release retrieved selected public registry JSON directly instead of connecting an MCP server. For future editor setup follow official documentation; review each registry component before installation.
- [21st.dev Magic MCP](https://github.com/21st-dev/magic-mcp): optional editor-time component discovery. Not connected in this release; it may require user authentication and availability of the hosted tool. Never include keys in client code or the deployment image.

## QA checklist for future edits
- Check 320 / 390 / 768 / 1024 / 1440 widths and both themes.
- Keyboard: Ctrl/Cmd+K, Escape, arrows/enter, focus restoration, visible focus.
- Touch: all essential actions remain reachable; swipe is optional (buttons and links still function).
- No synthetic stats: submission chart equals owner-scoped DB aggregation, all statuses represented with text.
- Mobile performance: one motion engine, dynamic chart import, no WebGL, no perpetual decorative effects, local optimized editorial asset.
- Security: route guards + server permission tests, no API keys, inspect source before adding packages.
- Full WCAG audit, Lighthouse measurements, live PostgreSQL/Redis/HTTPS tests and AdSense approval are separate launch steps; never claim completion without actual results.
