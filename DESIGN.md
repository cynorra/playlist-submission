---
version: alpha
name: PlaylistBridge
description: Independent music editorial marketplace, creator-first and trust-first.
colors:
  dark:
    background: "#111013"
    surface: "#1A191D"
    surfaceRaised: "#242328"
    text: "#F6F3ED"
    muted: "#A9A7AF"
    border: "#35333A"
    accent: "#D5F779"
    accentText: "#CCED70"
  light:
    background: "#F7F5F0"
    surface: "#FFFEFA"
    surfaceRaised: "#EEECE6"
    text: "#201F23"
    muted: "#5D5C64"
    border: "#D9D6D0"
    accent: "#BFE866"
    accentText: "#3E621E"
typography:
  display:
    fontFamily: Space Grotesk Variable
    fontWeight: 650
    letterSpacing: "-0.044em"
  body:
    fontFamily: Manrope Variable
    fontSize: 14px
    lineHeight: 1.6
rounded:
  input: 9px
  card: 12px
  hero: 16px
spacing:
  mobileGutter: 15px
  desktopGutter: 36px
  section: 36px
motion:
  hover:
    duration: 180ms
    timingFunction: ease-out
  transition:
    duration: 220ms
    timingFunction: ease-out
---

## Overview
The landing page persuades through real editorial imagery, not abstract AI gradients. Workspaces prioritize tasks, status, and clarity. A user can use both creator roles. No Spotify affiliation, fabricated metrics, paid placement, or promise of streams.

## Colors
Use CSS variables in app/globals.css as the runtime truth. Dark ink and ivory light surfaces form distinct themes; lime highlights primary navigation and positive actions, not every decorative element. Status always includes a text label.

## Typography
Display is compact, confident and editorial; body text is readable. Long text must wrap, titles should not truncate important meaning. Do not add filler eyebrows or decorative labels.

## Layout and spacing
Keep desktop sidebar + toolbar, bottom navigation on mobile, and use consistent gutters. Editorial home can be expressive; admin-like views remain calm. Reveal supplementary genre choices through swipe and controls; don't hide required actions on hover. Use semantic headings and labels.

## Components
Use Base UI for the command dialog, CMDK for command list, Sonner for confirmations, Embla for genre rail, Recharts for submission outcomes. Charts must be paired with real counts and accessible text. Adapt registry components to design tokens; do not import their entire theme.

## Motion
Use short purposeful transitions, no constant motion on the hero, no fake audio waveform or audio playback. Honor prefers-reduced-motion and touch. Restrict spotlight effects to one card; do not obstruct focus, labels, or navigation.

## Do's and Don'ts
- Do preserve original editorial photography, distinctive typography and consistent art direction.
- Do use actual API results and honest empty states.
- Do test mobile, keyboard navigation, light/dark and error states before delivery.
- Don't reproduce a third-party site's proprietary interface.
- Don't add heavy shaders, multiple overlapping animation engines or stock template sections.
- Don't run third-party agent scripts or registries blindly; inspect licenses, source and dependency changes first.
