# Deployment Guide — zeedat.lk (Namecheap cPanel)

Every push to `main` automatically runs tests, builds the Vite frontend, lints and smoke-tests the PHP backend, deploys both to Namecheap cPanel over FTPS, and verifies `https://zeedat.lk/` and `https://zeedat.lk/api/health`.

## Workflows

| Workflow | File | Trigger | Purpose |
| --- | --- | --- | --- |
| CI | `.github/workflows/ci.yml` | PRs to `main`, pushes to feature branches, manual | Frontend unit tests + Vite build, PHP syntax lint + API smoke tests |
| Deploy | `.github/workflows/deploy.yml` | Push to `main`, manual (`workflow_dispatch`) | Full test + build, FTPS deploy to Namecheap, live HTTPS health check |

## Server directory layout

The pipeline keeps PHP source code and production `.env` **outside** the web root (`public_html/`):

```text
/home/<cpanel-user>/
├── zeedat-backend/          # Non-public PHP API (deployed from backend/)
│   ├── .env                 # Created once on server; excluded from FTP overwrite
│   ├── config/
│   ├── controllers/
│   ├── public/index.php
│   ├── routes/
│   └── utils/
└── public_html/             # Web root for zeedat.lk (deployed from frontend/dist/ + deploy/cpanel/)
    ├── .htaccess            # HTTPS redirect, /api/* rewrite, SPA fallback, caching
    ├── api-entry.php        # Bridges /api/* to ../zeedat-backend/public/index.php
    ├── index.html
    ├── assets/
    ├── images/
    └── logo/
```

## One-time setup

### 1. Create a Namecheap cPanel FTP account

1. Log in to **Namecheap** → **Hosting List** → **Go to cPanel**.
2. Open **FTP Accounts**.
3. Create an account (for example `deploy` under `zeedat.lk`, so the username is `deploy@zeedat.lk`) with a strong password.
4. **Important — Directory field:** clear the default subfolder so the directory is your cPanel home root (`/home/<cpanel-user>/`). This allows the workflow to update both `/public_html/` and `/zeedat-backend/`.
5. Note your **FTP Server** hostname from cPanel (either `ftp.zeedat.lk` or your Namecheap server hostname such as `serverXXX.web-hosting.com`).

> Alternatively, you can use your main cPanel account credentials, which already root at `/home/<cpanel-user>/`, though a dedicated FTP account is easier to rotate.

### 2. Add GitHub Actions Secrets

In GitHub, open **Repository → Settings → Secrets and variables → Actions → Secrets** and add:

| Secret | Value |
| --- | --- |
| `FTP_SERVER` | Your Namecheap FTP host (e.g. `ftp.zeedat.lk` or `serverXXX.web-hosting.com`) |
| `FTP_USERNAME` | Full FTP username (e.g. `deploy@zeedat.lk` or your cPanel username) |
| `FTP_PASSWORD` | FTP account password |

### 3. Optional GitHub Actions Variables

Under **Settings → Secrets and variables → Actions → Variables**, you only need to add these if your hosting differs from the defaults:

| Variable | Default | When to override |
| --- | --- | --- |
| `CPANEL_PUBLIC_DIR` | `/public_html/` | Set to `/zeedat.lk/` if `zeedat.lk` is an Addon Domain instead of the primary domain |
| `CPANEL_BACKEND_DIR` | `/zeedat-backend/` | Only if you change the backend folder name (update `deploy/cpanel/api-entry.php` to match) |
| `SITE_URL` | `https://zeedat.lk` | Staging/preview URL |
| `VITE_API_BASE_URL` | `/api` | Separate API subdomain (e.g. `https://api.zeedat.lk`) |
| `FTP_PROTOCOL` | `ftps` | Fallback to `ftp` only if FTPS is blocked |
| `FTP_PORT` | `21` | Non-standard FTP port |

### 4. Production PHP version & `.env`

1. In cPanel → **Select PHP Version** (or **MultiPHP Manager**), ensure `zeedat.lk` uses **PHP 8.2+** with `pdo` and `pdo_mysql` enabled.
2. When database features are added later, create `/home/<cpanel-user>/zeedat-backend/.env` once via cPanel File Manager using `backend/.env.example` as a template. The pipeline explicitly excludes `.env` so production credentials are never overwritten or deleted.

## Triggering a deployment

- **Automatic:** push or merge any commit into `main`.
- **Manual:** go to **GitHub → Actions → Deploy to zeedat.lk (Namecheap) → Run workflow**.
