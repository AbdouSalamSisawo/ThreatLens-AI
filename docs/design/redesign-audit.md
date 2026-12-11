# UI/UX redesign — baseline audit

Audited on the running application (React 19 + Vite + Tailwind 4 frontend, FastAPI backend with the deployed v3.0.0 model). Every route was rendered at 1440 px and 390 px. A real scan, the validation error and the history flow were exercised in a browser. No console errors were found, apart from the expected 400 response for a rejected `javascript:` URL.

## What already works and must be preserved

- The scan pipeline end to end: server-side validation, feature extraction, the v3.0.0 model, exact per-URL explanations, the history store and the dashboard aggregates.
- Honest product framing: no simulated results, explicit limitations, URLs shown as inert text, and phishing URLs never linked.
- Authentication flows (Supabase): route guards, the safe `next` redirect and the PKCE callback.
- Hash routing, `prefers-reduced-motion` handling, skip-link and landmark structure.

## 1. Design problems

- **Generic "cyber" identity.** A near-black background, neon teal accent, grid texture, corner ticks and monospace type everywhere read as a template, not a research instrument.
- **The landing hero is the cliché composition**: text and buttons on the left, a floating animated radar card on the right. The card communicates nothing about the product.
- **No type hierarchy**: monospace is used for labels, numbers, captions and body notes alike. Page titles, card titles and section titles sit at similar weights.
- **Status colours are reused as decoration.** Green numbers appear in model metrics where nothing is "safe", and teal means both "brand" and "selected".

## 2. UX problems

- **The decision sentence is broken.** "…driven mainly by Number of digit characters in the full URL., Count of…": the feature descriptions keep their full stops inside the sentence.
- **Model evidence mixes directions.** Contributions are sorted by magnitude, so on a high-risk URL the first bar can be a factor pushing towards *benign*. It is hard to see what drove the verdict.
- **Inconsistent numbers on one screen.** The score shows "100/100", the prose "100%" and the footnote "99.7%".
- **The result page is very long.** Limitations, threat-intelligence status and provenance all sit at the same level as the verdict.
- **The landing page explains the product three times** in near-identical 3×2 card grids ("How it works", "What the system actually does", the responsible-use box).
- **"Clear all history" sits on the Overview dashboard**: a destructive action placed next to read-only statistics.

## 3. Inconsistent components

- Buttons come in five visual variants with different heights (the header "Scan a URL", the hero CTAs, the scanner submit, the "Copy" actions, "Apply").
- Cards use `panel`, `panel-inset` and ad-hoc borders with different paddings (16–24 px).
- Status badges differ between the dashboard, history and result views.

## 4. Broken or incomplete interactions

- **History rows look like links** (blue URL text) but there is no detail view reachable from them. The `/app/history/:scanId` route exists, but rows don't navigate to it.
- **History filters need an "Apply" button**, while search, classification and sort could apply immediately.
- **Two unlabelled "Copy" buttons** in the result footer: what each copies is unknown until clicked.
- **Invalid schemes (`javascript:`) reach the server** before being rejected; the client could catch them first.

## 5. Unnecessary features and clutter

- The redundant bar chart duplicates the donut chart on the Overview.
- The static "illustrative example" result on the landing page shows a made-up score (91/100); it looks like a real scan.
- Large blocks of repeated disclaimer text appear on every page.

## 6. Responsiveness problems

- **History overflows horizontally at 390 px.** The classification, score and time columns are cut off.
- Mobile pages are 4,000–4,900 px tall, mostly stacked card grids.

## 7. Accessibility issues

- Low-contrast faint text (`#64748b` on `#0b1016` ≈ 3.9:1) is used for real information (captions, table headers, timestamps).
- The donut chart conveys classification by colour only; it has no centre total or text alternative.
- Icon-only actions (delete row) rely on a `title` attribute only.

## 8. Technical issues

- The Supabase configuration error message refers to a stale path (`threatlens/frontend/.env`).
- Decorative CSS animations (radar sweep, pulse dot, scanline) remain from the template.

## Redesign priorities

1. A light, editorial "evidence report" visual system, with dedicated, non-decorative status tokens.
2. A new landing composition built around an annotated URL — what the model actually reads — instead of a floating card.
3. A result view that leads with the verdict and separates the signals raising risk from those lowering it.
4. Working history navigation, immediate filters and a mobile card layout.
5. Consistent components, contrast that meets WCAG 2.2 AA, and labelled icon actions.
