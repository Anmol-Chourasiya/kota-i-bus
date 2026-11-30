# Kota Live Bus Tracker — Design System (MASTER)

**Generated with:** `ui-ux-pro-max` Design Intelligence + User Reference Mockup  
**Target Stack:** Ionic 8 + Angular 19+ (Standalone, Signals, `@if`/`@for`, `OnPush`)  

---

## 1. Semantic Color Tokens (WCAG 2.1 AA Verified ≥ 4.5:1)

| Token | Hex Value | Usage | Verified Contrast |
| :--- | :--- | :--- | :---: |
| `--kb-brand` | `#007554` | Primary Emerald CTA buttons, active tab, map route accent | `5.5:1` on `#FFFFFF` |
| `--kb-brand-hover` | `#055c42` | Pressed / hover state of primary buttons | `7.8:1` on `#FFFFFF` |
| `--kb-mint-surface` | `#e6f7f1` | Soft mint highlights (`Plan Journey`, `On Time`, ETA chips) | `5.8:1` with `#055c42` |
| `--kb-amber-text` | `#b45309` | Live ETA countdown digits (`4 min`, `28 min`) on white | `5.02:1` on `#FFFFFF` |
| `--kb-amber-accent` | `#ea8a1a` | Live bus map pin highlight & icon badge border | `> 3:1` non-text UI |
| `--kb-canvas` | `#f4f8f6` | App light canvas background | — |
| `--kb-surface` | `#ffffff` | Cards, lists, bottom sheets, search pill | — |
| `--kb-border` | `#d5e4df` | Crisp 1px card & divider borders | — |
| `--kb-ink` | `#0f172a` | Primary headings & stop names | `17.4:1` on `#FFFFFF` |
| `--kb-muted` | `#475569` | Secondary labels & subtitles | `7.5:1` on `#FFFFFF` |
| `--kb-danger` | `#b91c1c` | Breakdown / Report Issue / Destructive actions | `6.5:1` on `#FFFFFF` |

---

## 2. Typography & Spacing Scale

- **Font Family:** `'Plus Jakarta Sans', system-ui, -apple-system, sans-serif`
- **Tabular Numerals:** Required (`font-variant-numeric: tabular-nums`) on all live ETAs, distances, speeds, and KPI counters to eliminate horizontal jitter on real-time ticks.
- **4/8dp Spacing Scale:** `--sp-1: 4px`, `--sp-2: 8px`, `--sp-3: 12px`, `--sp-4: 16px`, `--sp-5: 20px`, `--sp-6: 24px`.
- **Radii:** Cards `16px`, Buttons/Inputs `14px`, Chips/Pills `999px`, Small Icon Badges `10px`.

---

## 3. Interaction, Iconography & Accessibility Rules

1. **Zero Emojis as UI Icons:** Use only Ionicons outline/filled vectors or bespoke inline SVGs with consistent `2px` stroke width. Decorative icons beside text carry `aria-hidden="true"`.
2. **Touch Targets:** Minimum `44×44px` on all tappable buttons/rows (`48×48px` in Driver App) with `touch-action: manipulation`.
3. **Focus & Motion:** Never strip focus rings (`:focus-visible` uses `2px solid #007554` with `2px` offset); respect `@media (prefers-reduced-motion: reduce)`.
4. **Progressive Loading:** Render skeleton shimmer placeholders while initial data loads (zero blank flash, CLS `< 0.1`).
5. **Viewport Meta:** Always allow pinch-zoom (`width=device-width, initial-scale=1.0, viewport-fit=cover`).
