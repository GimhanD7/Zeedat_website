# Deployment Guide — zeedat.lk (Namecheap cPanel)

Every push to `main` automatically runs tests, builds the Vite frontend, lints and smoke-tests the PHP backend, deploys both to Namecheap cPanel over FTPS, and verifies `https://zeedat.lk/`, `https://zeedat.lk/api/health`, and that direct HTTP access to `/backend/` returns `403`.

## Workflows

| Workflow | File | Trigger | Purpose |
| --- | --- | --- | --- |
| CI | `.github/workflows/ci.yml` | PRs to `main`, pushes to feature branches, manual | Frontend unit tests + Vite build, PHP syntax lint + API smoke tests |
| Deploy | `.github/workflows/deploy.yml` | Push to `main`, manual (`workflow_dispatch`) | Full test + build, FTPS deploy to Namecheap, live HTTPS + security verification |

## Server directory layout

Both the Vite frontend and PHP backend live under `public_html/`, while two layers of `.htaccess` rules (`public_html/.htaccess` and `public_html/backend/.htaccess`) block all direct HTTP access to `/backend/*` and `.env`:

```text
/home/<cpanel-user>/public_html/
├── .htaccess                # Forces HTTPS, blocks /backend/*, routes /api/* -> api-entry.php, SPA fallback
├── api-entry.php            # Bridges /api/* to ./backend/public/index.php
├── index.html               # Built Vite frontend
├── assets/
├── images/
├── logo/
└── backend/                 # PHP REST API (deployed from backend/)
    ├── .htaccess            # Require all denied (defense-in-depth)
    ├── .env                 # Created once on server; excluded from FTP overwrite
    ├── config/
    ├── controllers/
    ├── public/index.php
    ├── routes/
    └── utils/
```

## One-time setup

### 1. Create a Namecheap cPanel FTP account

1. Log in to **Namecheap** → **Hosting List** → **Go to cPanel**.
2. Open **FTP Accounts**.
3. Create an account (for example `deploy` under `zeedat.lk`, so the username is `deploy@zeedat.lk`) with a strong password.
4. **Directory field:** leave blank (cPanel home root `/home/<cpanel-user>/`) so `/public_html/` and `/public_html/backend/` resolve cleanly.
5. Click **Configure FTP Client** to note your **FTP Server** hostname (e.g. `ftp.zeedat.lk`).

### 2. Add GitHub Actions Secrets

In GitHub, open **Repository → Settings → Secrets and variables → Actions → Secrets** and add:

| Secret | Value |
| --- | --- |
| `FTP_SERVER` | Your Namecheap FTP host (e.g. `ftp.zeedat.lk`) |
| `FTP_USERNAME` | Full FTP username (e.g. `deploy@zeedat.lk`) |
| `FTP_PASSWORD` | FTP account password |

### 3. Optional GitHub Actions Variables

Under **Settings → Secrets and variables → Actions → Variables**, only add these if your hosting differs from defaults:

| Variable | Default | When to override |
| --- | --- | --- |
| `CPANEL_PUBLIC_DIR` | `/public_html/` | Set to `/zeedat.lk/` if `zeedat.lk` is an Addon Domain instead of the primary domain |
| `CPANEL_BACKEND_DIR` | `/public_html/backend/` | Set to `/zeedat.lk/backend/` if `zeedat.lk` is an Addon Domain |
| `SITE_URL` | `https://zeedat.lk` | Staging/preview URL |
| `VITE_API_BASE_URL` | `/api` | Separate API subdomain (e.g. `https://api.zeedat.lk`) |
| `FTP_PROTOCOL` | `ftps` | Fallback to `ftp` only if FTPS is blocked |
| `FTP_PORT` | `21` | Non-standard FTP port |

### 4. Production PHP version, `.env`, and First Admin Account

1. In cPanel → **Select PHP Version** (or **MultiPHP Manager**), ensure `zeedat.lk` uses **PHP 8.2+** with `pdo` and `pdo_mysql` enabled.
2. Create `/home/<cpanel-user>/public_html/backend/.env` once via cPanel File Manager with permission `600`:
   ```env
   APP_ENV=production
   DB_HOST=localhost
   DB_PORT=3306
   DB_DATABASE=your_database_name
   DB_USERNAME=your_database_user
   DB_PASSWORD='your_database_password'
   ADMIN_SETUP_TOKEN='choose-a-one-time-setup-code'
   ```
   The pipeline explicitly excludes `.env` so production credentials are never overwritten or deleted.
3. Open `https://zeedat.lk/admin` (or `https://zeedat.lk/#/admin`), enter your name, email, password (10+ characters), and your `ADMIN_SETUP_TOKEN` to create the `admin_users` table and your owner account.
4. Once signed in, remove `ADMIN_SETUP_TOKEN` from `public_html/backend/.env` (setup also permanently locks itself once any admin exists).
   - Manual SQL migration is also tracked in `database/migrations/202612110001_create_admin_users.sql`.

## Triggering a deployment

- **Automatic:** push or merge any commit into `main`.
- **Manual:** go to **GitHub → Actions → Deploy to zeedat.lk (Namecheap) → Run workflow**.
