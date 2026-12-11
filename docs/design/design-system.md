# ThreatLens AI design system

ThreatLens reads the structure of a link so a person can decide whether to trust it. The visual identity follows from that job: **paper and ink**, so evidence reads like a careful report; **one brand colour** for actions; **status colours reserved for verdicts**; and a typeface chosen because it keeps look-alike characters apart.

Implementation: tokens and component classes in `frontend/src/styles/index.css`, React primitives in `frontend/src/components/ui.tsx`, verdict vocabulary in `frontend/src/components/StatusBadge.tsx`.

## Typography

| Role | Face | Use |
|---|---|---|
| Text and headings | Atkinson Hyperlegible Next (variable) | Everything except URLs |
| URLs | Atkinson Hyperlegible Mono (variable) | Submitted and stored links only |

Atkinson Hyperlegible was designed by the Braille Institute to make confusable characters (`l`/`1`/`I`, `O`/`0`, `rn`/`m`) distinct. Those are the characters look-alike phishing domains exploit. Both faces are self-hosted (`@fontsource-variable/*`), so no visitor IP address is sent to a font CDN.

Scale (rem): 0.8125 caption · 0.875 small · 0.9375 dense body · 1 body · 1.125 lead · 1.25 card title · 1.75–2 page title · 2.5–3.25 landing display. Weights: 400 text, 600 labels and actions, 700 titles. Sentence case everywhere; no all-caps labels.

## Colour

| Token | Hex | Role | Contrast |
|---|---|---|---|
| `bg` | `#F3F5F8` | Paper (page) | — |
| `surface` | `#FFFFFF` | Cards, inputs | — |
| `text` | `#121A2B` | Primary ink | 15.9:1 on paper |
| `text-dim` | `#465163` | Secondary text | 7.4:1 |
| `text-faint` | `#5B6577` | Captions and metadata | 5.4:1 |
| `accent` | `#2B2FA0` | Actions, links, active state | 10.4:1 on white |
| `accent-soft` | `#E0E3FF` | Evidence highlight, selection | — |
| `control` | `#828C9E` | Form-control boundary | 3.4:1 (WCAG 1.4.11) |
| `border` | `#E1E5EC` | Hairlines, card borders | decorative only |

**Verdict colours are reserved.** They never decorate; each always appears with an icon and a text label.

| Verdict | Ink | Fill | Line | Icon |
|---|---|---|---|---|
| High risk | `#B42318` | `#FEF3F2` | `#FDA29B` | ShieldAlert |
| Suspicious | `#A54907` | `#FFFAEB` | `#FDC66E` | ShieldQuestion |
| Likely benign | `#067647` | `#ECFDF3` | `#75E0A7` | ShieldCheck |
| Uncertain / not available | `#465163` | `#F2F4F7` | `#D0D5DD` | CircleHelp |

Every verdict ink colour is at least 5.4:1 on its own fill.

## Spacing, radius, elevation

- Spacing follows the 4 px Tailwind scale. Page gutter 16 px (mobile), 24 px (tablet), 32 px (desktop). Card padding 20 px, or 24 px from `sm` up. Gap between page sections 32–48 px.
- Content widths: running text ≤ 68ch (`.measure`); workspace pages ≤ 1120 px; the landing page ≤ 1200 px.
- Radius by hierarchy: controls 8 px, cards 12 px, badges and pills fully rounded.
- Elevation: none on cards (a 1 px border separates them from the paper). Shadow `--shadow-pop` is used only for floating layers (menus, popovers).

## Components

| Component | Where | Rules |
|---|---|---|
| `Button` / `ButtonLink` | `ui.tsx` | Variants primary, secondary, ghost, danger; 44 px minimum height (36 px `sm`); one primary per view |
| `PageHeader` | `ui.tsx` | Title + optional description + actions; every workspace page starts with one |
| `Alert` | `ui.tsx` | Tones info, success, warning, danger; icon + text, never colour alone |
| `EmptyState` | `ui.tsx` | Says what is empty and offers the next action |
| `Spinner` | `ui.tsx` | `role="status"` with a text label |
| `StatusBadge` | `StatusBadge.tsx` | The only way a verdict is rendered |
| `.input`, `.field-label`, `.field-hint` | CSS | Visible label above every field; error via `aria-invalid` + text |
| `.link` | CSS | Underlined inline links (not colour alone) |
| `.url-text` | CSS | URLs are inert text, never anchors |

## Iconography

Lucide only, 16 px in buttons and badges, 18–20 px in alerts and navigation, with a 2 px stroke. An icon is decorative (`aria-hidden`) unless it is the only content of a control, in which case the control has an `aria-label`.

## Motion

- No ambient or decorative animation.
- Allowed: the indeterminate progress bar while a check runs, a single 320 ms reveal when a result arrives, and hover/press colour transitions (120 ms).
- Everything is disabled under `prefers-reduced-motion`.

## Breakpoints

Tailwind defaults: `sm` 640, `md` 768, `lg` 1024, `xl` 1280. The workspace sidebar appears from `lg`. Below `md`, tables become stacked lists.
