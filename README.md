# ZEEDAT

Local-only ZEEDAT storefront design: React JSX + Vite frontend, PHP REST API scaffold, and a lazy PDO/MySQL connection factory. The frontend now includes a responsive homepage, category filtering, sample catalog search, product preview dialogs, mobile navigation, campaigns, care section, and FAQs. No checkout, authentication, or production database connection is implemented.

## Requirements

- Node.js 20.19+ or 22.12+ (Node 22 recommended) and npm.
- PHP 8.2+ with PDO; enable `pdo_mysql` when database work begins.
- MySQL 8+ only for future database development. Startup and health checks do not need MySQL.

## Local startup

From the project root, open two terminals.

Frontend (PowerShell):

```powershell
cd frontend
Copy-Item .env.example .env # First setup only; preserve an existing .env.
npm.cmd ci
npm.cmd run dev
```

Open http://127.0.0.1:5173. On macOS/Linux use `cp` and `npm` instead of `Copy-Item` and `npm.cmd`.

Backend (PowerShell, from project root):

```powershell
Copy-Item backend/.env.example backend/.env # First setup only.
php -S 127.0.0.1:8000 -t backend/public backend/public/index.php
```

The PHP built-in server is for local development only. Its document root must be `backend/public`, never the repository root. Environment values supplied by the process take precedence over `backend/.env`. The small dotenv reader supports literal, optionally quoted single-line values; it does not interpolate variables or strip inline comments.

## Verify

```powershell
# Run with the backend terminal active:
Invoke-RestMethod http://127.0.0.1:8000/api/health
# With both servers active, verify Vite's development proxy:
Invoke-RestMethod http://127.0.0.1:5173/api/health
# Build frontend:
cd frontend
npm.cmd run build
```

Health response: `{"status":"ok","service":"zeedat-api"}`. This checks the API process, not database readiness. Unknown paths return JSON 404; methods other than GET on `/api/health` return JSON 405 and `Allow: GET`.

PHP syntax check from project root:

```powershell
Get-ChildItem backend -Recurse -Filter *.php | ForEach-Object { php -l $_.FullName }
```

`npm.cmd run preview` previews the built static frontend; it does not provide the development API proxy. A future deployment must route `/api` to PHP or configure an appropriate API origin and CORS policy.

## Structure

```text
frontend/
  public/                  Static assets (reserved)
  src/
    components/            Shared UI (reserved)
    layouts/               Page shells
    pages/                 Route-level pages
    admin/                 Future admin UI (reserved)
    hooks/                 React hooks (reserved)
    services/              API request functions
    store/                 Future state management (reserved)
    styles/                Brand tokens and minimal base styles
    utils/                 Shared helpers (reserved)
backend/
  config/                  Local environment loader and lazy PDO factory
  controllers/             HTTP actions
  models/                  Future data access (reserved)
  middleware/              Future request middleware (reserved)
  routes/                  API route map
  services/                Future business logic (reserved)
  utils/                   JSON response helper
  public/index.php         API entry point
database/
  migrations/              Ordered schema changes (reserved)
  schema/                  Schema snapshots (reserved)
  seeds/                   Development seed data (reserved)
docs/                      Architecture and phase boundaries
```

Empty folders contain `.gitkeep` so Git can retain the structure. No Git repository is initialized by this scaffold.

## Configuration and brand

Use the two `.env.example` files for local configuration. Never commit credentials; `.env` files are ignored. Every `VITE_*` value is public browser configuration. Database credentials are deliberately blank, and the PDO factory is not called by startup or health checks. Future queries should use prepared statements.

The supplied palette is defined in `frontend/src/styles/tokens.css`: black `#000000`, carbon `#141414`, yellow `#F5DD35`, amber `#F5B82E`, orange `#F4512D`, white `#FFFFFF`, pearl `#FAFAF5`, silver `#B9BABD`. Barlow Condensed and Manrope are served locally through Fontsource packages. Their licenses are included in those packages. The original logo was recovered from the referenced conversation and preserved in `frontend/public/logo/zeedat-original.png`. The header uses its symbol with a responsive text wordmark.

The frontend runs independently of PHP. All products are clearly labeled concepts, with generated illustrative images and no invented prices or stock claims. See [frontend design notes](docs/frontend-design.md) for components, assets, and verification.

See [architecture](docs/architecture.md) and [database conventions](database/README.md). Agent and contributor rules are in [CLAUDE.md](CLAUDE.md).
