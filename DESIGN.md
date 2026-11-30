# DESIGN.md: Khazna (خزنة)

Dial: ENERGY 3 / RHYTHM 2 / MOTION 2

## Brand Identity & Purpose
- **Product Name:** Khazna (خزنة), mobile-first photo expense tracker and local-first PWA.
- **Visual Language:** Neo-Brutalism / RetroUI editorial style accented by the Khazna circular calligraphic badge (`#FC5501` orange + `#121013` ink black + `#FFF8F0` warm cream).
- **Reading this as:** Mobile-first personal finance photo journal for Indonesian users, in an Arabic-accented Neo-Brutalist editorial style, dial ENERGY 3 / RHYTHM 2 / MOTION 2.

## Palette & Contrast Rules (WCAG Verified)
- `--color-bg`: `#FFF8F0` (Warm Cream background)
- `--color-surface`: `#FFFFFF` (Primary cards, inputs, bottom sheet)
- `--color-surface-muted`: `#F3ECE1` (Secondary panels, photo frame background)
- `--color-ink`: `#121013` (Primary ink, borders, hard offset shadows; 17.97:1 on cream)
- `--color-ink-muted`: `#524C48` (Secondary metadata; 8.02:1 on cream, 8.45:1 on white)
- `--color-primary`: `#FC5501` (Brand Orange from logo; use `#121013` ink text on orange for 5.80:1 WCAG AA/AAA normal & large contrast; avoid small white text on orange since `#FFFFFF` on `#FC5501` is 3.26:1)
- `--color-primary-hover`: `#E24A00`
- `--color-success`: `#15803D` (`#DCFCE7` container)
- `--color-danger`: `#DC2626` (`#FEE2E2` container)
- `--color-warning`: `#B45309` (`#FEF3C7` container)

## Typography & Why
- **Heading & Nominal Display:** `Unbounded` (700/900) with `tabular-nums`. Reason: blocky geometric letterforms echo the calligraphic weight of the Khazna logo and make Rupiah totals unmistakable at phone distance.
- **Body, Form Inputs & Nav:** `Space Grotesk` (500/600/700). Reason: clean geometric readability on 320px screens while preserving Neo-Brutalist character.
- **Self-hosted:** Bundled via `@fontsource` WOFF2 so offline PWA and 1080x1920 Canvas PNG/MP4 exports never fall back to system fonts.

## Geometry, Borders & Elevation
- Border thickness: `2.5px solid #121013` (`3px` on raised center Camera button and Wrapped cards).
- Hard offset shadows: `2px 2px 0 #121013` (sm), `4px 4px 0 #121013` (md), `6px 6px 0 #121013` (lg). Zero soft blur shadows.
- Border radius: `10px` on inputs/buttons/transaction cards, `16px` on summary cards/sheets, `6px` on status chips, `9999px` strictly reserved for the circular Khazna badge and centered Camera FAB.

## Motion Purpose
- **Bottom Nav:** Spring active tab indicator (`layoutId`, stiffness 450, damping 30) and physical press detent (`translate(3px, 3px)` + shadow collapse) so navigation feels tactile.
- **Tab Transitions:** Fast directional horizontal slide (`x: +/-24px`, `200ms`) aligned to tab index order, wrapped in `MotionConfig reducedMotion="user"`.
- **Content Reveal:** Subtle GPU `transform`/`opacity` entrance on initial mount; SVG chart bars scale smoothly on `Y` axis (`transform-origin: bottom`). Zero infinite bounce/pulse loops.
