# ZEEDAT design system (Module 01)

Reusable foundations and UI components for every storefront and admin module. Preview everything in the development-only showcase:

```bash
cd frontend
npm run dev
# open http://127.0.0.1:5173/design-system/
```

The showcase (`frontend/design-system/index.html`, `src/design-system/`) is not a Vite build input, so it never ships in `dist/`. It uses illustrative data from `src/mocks/designSystemSamples.js` only.

## Files

| Path | Purpose |
|------|---------|
| `src/styles/tokens.css` | Single source of truth: palette, semantic colours, type, spacing, layout, radius, elevation, focus, motion, z-index |
| `src/styles/design-system.css` | Component styles, all prefixed `zd-` (imported by `global.css`) |
| `src/styles/tailwind.css` | Tailwind v4 entry: `tw:` prefix, no preflight, theme limited to ZEEDAT tokens; imported **after** `global.css` |
| `src/components/ui/` | React components; import from `components/ui/index.js` |
| `src/store/toastStore.js` | Zustand toast queue and `toast` API |
| `src/utils/cx.js`, `formatPrice.js`, `gridSpan.js` | Class joining, null-safe price formatting, grid span variables |
| `tests/design-system.test.js` | Palette, radius and contrast guards; utility and toast store tests |

## Tokens

- **Palette** (unchanged brand values): black, carbon, yellow, amber, orange, white, pearl, silver.
- **Support shades** (derived, UI chrome only): graphite `#2A2A2A`, stone 700 `#55564F` (muted text), stone 300/200/100 (borders, fills), orange ink `#B23A1C` (error and sale text, since brand orange is below 4.5:1 on white).
- **Semantic roles**: `--color-text`, `--color-text-muted`, `--color-surface`, `--color-surface-alt`, `--color-surface-inverse`, `--color-border`, `--color-action`, `--color-promo`, `--color-danger`, and so on. Components use roles rather than raw palette names where a role exists.
- **Type**: fluid headings `--text-display` → `--text-h4` (360–1280px), body `--text-lg/base/sm/xs`.
- **Spacing**: 4px base, `--space-1` (4px) to `--space-24` (96px), and a fluid `--space-section`.
- **Radius**: `--radius-sm` 4px, `--radius-md` 6px, `--radius-lg` 8px; `--radius-round` only for dots and swatches. A test fails if component CSS hardcodes any other radius.
- **Elevation**: `--shadow-raised` and `--shadow-overlay`, for floating layers only.
- **Breakpoints**: tablet ≥ 768px, desktop ≥ 1024px, wide ≥ 1280px (mobile-first).

## Components

| Component | Notes |
|-----------|-------|
| `Container`, `Section`, `Grid`, `Col`, `Stack`, `Cluster` | `Section tone`: `light` (shopping), `pearl`, `dark` (campaigns). `Col span/md/lg/startMd/startLg`; spans fall back from desktop to tablet to mobile. Column gutters are fixed by `--grid-gap` (wide gaps across 12 columns would overflow phones); `Grid rowGap` adjusts vertical spacing |
| `Heading`, `Eyebrow`, `Text` | `Heading as="h2" size="display"`: semantic level and visual size are independent |
| `Button`, `IconButton` | Variants: primary (yellow), secondary, outline, ghost. Sizes sm/md/lg, `block`, `loading`, `disabled`, `href`. IconButton requires `label` |
| `TextField`, `TextArea`, `Select`, `SearchField`, `Checkbox` | Visible labels, hint and error wired with `aria-describedby`/`aria-invalid`; 16px text; native select; search uses `role="search"`, and Escape or the clear button empties it |
| `Badge`, `PromoTag` | Badge variants: neutral, outline, dark, accent, promo, plus `status`. Over imagery, use filled variants only |
| `Price` | Shows "Price to be confirmed" when the amount or currency is unknown; sale styling only when compare-at is higher |
| `ProductCard` | One tab stop (title link stretches over the card) plus an optional `action` slot |
| `Breadcrumbs` | `nav` + `ol`, last item `aria-current="page"` |
| `Modal`, `Drawer` | Native `<dialog>` with `showModal()`: focus containment, Escape, backdrop click, scroll lock, focus return. Modal becomes a bottom sheet below 768px; Drawer opens from the `side` you pass (`right`, `left` or `full`, which covers the viewport and is used for mobile search). Dialogs carry `zd-tone-light` |
| `Toaster`, `toast` | Mount `<Toaster />` once. `toast.success/info/error(title, { message, action })`. Errors use `role="alert"` and stay until dismissed; others auto-dismiss after 5s, pausing on hover or focus; at most 3 |
| `Skeleton`, `SkeletonText`, `ProductCardSkeleton`, `LoadingRegion` | Skeletons are `aria-hidden`; `LoadingRegion` sets `aria-busy` and announces one status message |
| `EmptyState`, `ErrorState` | Icon, title, text, actions; ErrorState uses `role="alert"` |

## Usage rules

- One primary (yellow) button per view. Orange only for genuine, verified promotions (at most one promo element per view).
- Never pass placeholder prices or stock to components; leave them `null`.
- New components: add styles to `design-system.css` with the `zd-` prefix using tokens only, export from `components/ui/index.js`, and add a showcase section.
- Tailwind utilities are available as `tw:*` for one-off layout. Prefer components and tokens for anything reusable.
- Focus: 3px orange outline with an offset (inputs: carbon + orange ring). Do not remove outlines.
- Motion: 120–320ms colour/opacity/transform transitions; everything stops under `prefers-reduced-motion`.
- Nested surfaces: a light panel opened from a dark section (dropdown, mega panel, popup, dialog) must carry `zd-tone-light`, otherwise dark-tone rules leak in (for example, white outline buttons on a white panel). The reverse also works: a `zd-tone-dark` card inside a light panel keeps its dark styling.

## Relationship to the existing storefront

The current homepage and product page still use their original classes (`.button`, `.product-card`, `.empty-state`, …) and are unchanged. They will adopt these components when their modules are rebuilt. Until then `components/ProductCard.jsx` (legacy homepage card) and `components/ui/ProductCard.jsx` (design system) coexist.
