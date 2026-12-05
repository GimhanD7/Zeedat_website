# CLAUDE.md — ZEEDAT

Standing instructions for any agent working in this repository. Read this file, then `docs/architecture.md`, before changing anything.

## Role and project

Act as senior full-stack developer, UI/UX designer and software architect for **ZEEDAT — Connecting You, Always.**
Business: smartphones, computers, mobile accessories, computer accessories, gaming products, and optional repair services.

## Tech stack (target)

- Frontend: React (JSX, not TypeScript) + Vite, Tailwind CSS plus custom CSS, React Router, Zustand, Axios, Lucide React, Motion (only where motion adds meaning).
- Backend: PHP 8.x REST API, MySQL via PDO with prepared statements only.
- Deployment: Apache on cPanel (`.htaccess` rewrites, no Node at runtime; ship the Vite `dist/` build as static files).

Current state differs from the target; see "Current state" below. Libraries are adopted in the Foundation module, not ad hoc.

## Brand

- Logo: `frontend/public/logo/zeedat-original.png`. Use it unmodified: no recolouring, cropping, redrawing, filters or stretched aspect ratio.
- Palette (single source: `frontend/src/styles/tokens.css`; Tailwind theme must reference these, never duplicate hex values):
  Black `#000000`, Carbon `#141414`, Yellow `#F5DD35`, Amber `#F5B82E`, Orange `#F4512D`, White `#FFFFFF`, Pearl `#FAFAF5`, Silver `#B9BABD`.
- Type: Barlow Condensed for headings, Manrope for body, both self-hosted via Fontsource.

## Design direction: Premium Industrial Tech

- Original retail experience: editorial typography, intentional asymmetry, clean grids, generous whitespace, restrained motion, realistic product photography.
- Black/Carbon for campaign sections; White/Pearl for shopping areas.
- Yellow = primary actions. Orange = promotions only, used sparingly.
- Avoid: excessive gradients, glassmorphism, glow effects, oversized rounded cards, generic AI marketing copy, repetitive section layouts, copying any specific retailer's look.
- Respect `prefers-reduced-motion`; motion must never gate content.

## Development rules

1. Inspect existing files before editing. Preserve working code; do not overwrite unrelated files.
2. Implement **only the requested module**. Do not build ahead.
3. Reusable components, centralized design tokens, semantic accessible HTML (landmarks, labels, focus states, keyboard support, alt text), responsive from 360px up.
4. No hardcoded credentials or secrets. Backend secrets live in `backend/.env` (git-ignored). Every `VITE_*` value is public.
5. Mock data is allowed during UI work but must be clearly separated (`frontend/src/mocks/` or a file marked as illustrative) and swappable for API data behind a service function.
6. **Never invent** real inventory, prices, stock, warranties, delivery terms, contact details, addresses or business policies. Unknown values stay `null` and the UI shows a neutral "to be confirmed" state.
7. Test every module (unit tests via `node --test`, build, and a browser check for UI) and finish with a report: changed files, tests run and results, assumptions, remaining issues.
8. Keep this file and `docs/` current when architecture is approved or changes.

## Commands

```bash
# Frontend (from frontend/)
npm test          # node --test tests/
npm run build     # Vite production build
npm run dev       # http://127.0.0.1:5173, proxies /api to :8000

# Backend (from repo root). PHP is not on PATH on this machine; XAMPP's binary works:
C:/xampp/php/php.exe -S 127.0.0.1:8000 -t backend/public backend/public/index.php
C:/xampp/php/php.exe -l <file>   # syntax check
```

Local database note: XAMPP provides MariaDB 10.4, not MySQL 8. Write SQL that runs on both (avoid MySQL-8-only features such as CTE-heavy or JSON-table syntax unless the target host is confirmed).

## Current state (verified 2026-12-05)

- Frontend: React 19 + Vite 7. Hash-based routing: all links are built by `src/utils/routes.js` (`readRoute` + href builders); `useStorefrontRoute` returns the parsed route. Homepage and product details page use their original custom CSS (`global.css`, `product-details.css`) and are not yet migrated to the design system.
- **Module 01 design system: done.** Tokens in `src/styles/tokens.css`, component CSS in `src/styles/design-system.css` (`zd-` prefix), components in `src/components/ui/` (import from `index.js`), toast store in `src/store/toastStore.js`. Dev-only showcase at `/design-system/` (not in the build). See `docs/design-system.md`.
- **Module 02 header & navigation: done.** `MainLayout` wraps every page; navigation components in `src/components/navigation/`, styles in `src/styles/navigation.css`, taxonomy in `src/config/navigation.js` (proposed), search via `src/services/searchService.js` (sample index in `src/mocks/`). Unbuilt destinations render `PlaceholderPage`. See `docs/navigation.md`.
- Installed: Tailwind v4 (`tw:` prefix, no preflight; `tailwind.css` is imported after `global.css`), Lucide React, Zustand. Not yet installed: React Router, Axios, Motion.
- Tests: `frontend/tests/`, 22 passing (`npm test`).
- Backend: front controller + route map, `GET /api/health`, lazy PDO factory, JSON response helper. No database tables.
- No git repository initialised.

## Design system rules

- Build UI from `components/ui`; new primitives go there with `zd-` CSS using tokens only, plus a showcase section and a `docs/design-system.md` entry.
- Never hardcode colours, radii or spacing in component CSS; extend `tokens.css` instead. Tests enforce the palette, the 4–8px radius limit and AA contrast.
- Grid column gutters are fixed (`--grid-gap`); only row spacing varies (`Grid rowGap`).
- Light panels opened from dark sections (dropdowns, popups, dialogs) need `zd-tone-light`, or dark-tone styles leak in.
- Build every link with the helpers in `utils/routes.js`; never hand-write `#/...` strings.
- Visual checks: headless Edge enforces a ~500px minimum window, so verify phone widths with CDP device emulation or iframes, not `--window-size`. `global.css` sets smooth scrolling: use `behavior: 'instant'` in scripted scroll checks.

## Module workflow

Modules are delivered one at a time from the roadmap in `docs/architecture.md`. Each module: confirm scope → inspect → implement → test → update docs → report.
