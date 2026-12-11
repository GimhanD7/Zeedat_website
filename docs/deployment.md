# Deployment guide: zeedat.lk (Namecheap cPanel)

Every push to `main` tests the project, builds it, uploads it to cPanel over FTPS and checks the live site. The server needs a one-time set-up first: **database, `.env`, PHP version, owner account**.

> Do the one-time set-up (steps 1 to 4) **before** the full store reaches `main`. Until the database is connected, the shop opens but its lists and the admin can't load.

## Workflows

| Workflow | File | Runs on | What it does |
|---|---|---|---|
| CI | `.github/workflows/ci.yml` | Pull requests to `main`, pushes to other branches, by hand | Frontend tests, release build, PHP syntax, API smoke test. Publishes nothing |
| Deploy | `.github/workflows/deploy.yml` | Push to `main`, by hand | The same, then uploads and checks the live site |

Both build with `npm run release` (`frontend/scripts/build-release.mjs`). It stops when sample records, secrets or private files would be published. The same command on a computer makes the files for an upload by hand.

The live check fails with a clear message when the files are online but the database isn't connected, or when `/backend` can be opened from the web.

## Server layout

```text
/home/<cpanel-user>/
├── zeedat-private/          # Repair photos (STORAGE_PATH). Created by the API
└── public_html/
    ├── .htaccess            # HTTPS, blocks /backend/*, sends /api/* to api-entry.php, security headers
    ├── api-entry.php        # Bridges /api/* to ./backend/public/index.php
    ├── index.html  assets/  images/  logo/
    ├── media/               # Uploaded product images. Deployments never remove them
    └── backend/             # PHP REST API
        ├── .htaccess        # Require all denied (second lock)
        ├── .env             # Made once on the server. Deployments never touch it
        ├── env-production.txt   # Template for .env
        └── database/migrations/
```

zeedat.lk as an **addon domain**: its folder may be `/zeedat.lk/` instead of `/public_html/`. Use that folder in every step, and set the variables in step 5.

## One-time set-up

### 1. Database

1. cPanel > **MySQL Databases**: create a database and a user with a strong generated password, and add the user to the database with **All privileges**.
2. **phpMyAdmin** > select the new **empty** database > **Import** > `database.sql` > **Go**. Make that file with `npm run release` (`release/database.sql`). It holds tables, settings and the store's categories, and no products or people. Import it once only.

A database that already has the earlier `admin_users` table: use a new, empty one instead. The full store has its own staff accounts.

### 2. Settings

1. File Manager > **Settings** > tick **Show hidden files**.
2. In `public_html/backend` (create the folder if it isn't there), create a file called `.env`. Copy the text of `deploy/cpanel/env-production.txt` into it and replace every `CHANGE_ME`.
3. Set its permissions to `0600`.

| Setting | Value |
|---|---|
| `DB_DATABASE`, `DB_USERNAME` | The full names cPanel shows, for example `account_zeedat` |
| `DB_PASSWORD` | In quotes. It can't be empty in production |
| `STORAGE_PATH` | A folder outside `public_html` |
| `MAIL_FROM` | An address that exists in cPanel > Email Accounts |
| `MEDIA_PATH` | Not needed: `public_html/media` is found by itself |

An older `.env` with `ADMIN_SETUP_TOKEN`: delete that line. It is no longer used.

### 3. PHP

cPanel > **Select PHP Version** (or MultiPHP Manager): PHP **8.2 or newer** with `mbstring`, `fileinfo` and the MySQL driver. If the list has `nd_pdo_mysql`, tick that one and untick `pdo_mysql`; otherwise use `pdo_mysql`. Under its options set `upload_max_filesize` to at least `8M` and `post_max_size` to `24M`.

Prefer **Select PHP Version**. MultiPHP Manager writes its choice into `public_html/.htaccess`, and a deployment that changes that file removes it.

### 4. Owner account

This needs the backend files on the server, so do it right after the first deployment. cPanel > **Terminal**:

```bash
php ~/public_html/backend/bin/console.php migrate:status
php ~/public_html/backend/bin/console.php staff:create --email=YOU@EXAMPLE.COM --first=NAME --last=SURNAME --role=owner
```

The first command lists every line as `applied`. The second asks for a password: at least 10 characters, with letters and numbers.

**Without Terminal, in phpMyAdmin** (no password is typed into the database):

1. Open `https://zeedat.lk/#/account/register` and register with your own email and a strong password.
2. phpMyAdmin > the database named in `DB_DATABASE` > **SQL**. Put your email in this line and press **Go**:

```sql
INSERT IGNORE INTO user_roles (user_id, role_id) SELECT u.id, r.id FROM users u JOIN roles r ON r.slug = 'owner' WHERE u.email = 'YOU@EXAMPLE.COM';
```

3. It must say **1 row inserted**. Sign in at `https://zeedat.lk/#/admin` with the same email and password. "0 rows" means that email isn't registered in this database, or is already an owner.

Or with cPanel > **Cron Jobs**, every minute, with a temporary password (no `%` or `'` in it):

```bash
echo 'TEMPORARY-PASSWORD-1' | php /home/ACCOUNT/public_html/backend/bin/console.php staff:create --email=YOU@EXAMPLE.COM --first=NAME --last=SURNAME --role=owner
```

Delete the cron job after a minute or two, sign in and change the password at once.

### 5. GitHub settings for the upload

Already done if the Deploy workflow has run before. **Repository > Settings > Secrets and variables > Actions**.

| Secret | Value |
|---|---|
| `FTP_SERVER` | The FTP host, for example `ftp.zeedat.lk` |
| `FTP_USERNAME` | The full FTP user name, for example `deploy@zeedat.lk`. Its directory is the cPanel home folder |
| `FTP_PASSWORD` | The FTP password |

Variables are only needed when the hosting differs from the defaults:

| Variable | Default |
|---|---|
| `CPANEL_PUBLIC_DIR` | `/public_html/` (addon domain: `/zeedat.lk/`) |
| `CPANEL_BACKEND_DIR` | `/public_html/backend/` (addon domain: `/zeedat.lk/backend/`) |
| `SITE_URL` | `https://zeedat.lk` |
| `FTP_PROTOCOL`, `FTP_PORT` | `ftps`, `21` |
| `VITE_MAP_PROVIDER`, `VITE_GOOGLE_MAPS_KEY` | Empty: store maps are links only |

`VITE_API_BASE_URL` is no longer read: the site always calls `/api/v1` on its own domain, which the sign-in cookie needs.

## Publish

1. Back up the database (phpMyAdmin > Export) and `public_html`.
2. Open a pull request to `main` and wait for **CI** to turn green.
3. Merge it. **Deploy** starts by itself; follow it under **Actions**.
4. When the release has a new file in `database/migrations/`, run `php ~/public_html/backend/bin/console.php migrate` in Terminal.

**By hand instead:** `npm run release`, then extract `release/zeedat-website.zip` inside `public_html`. Pause the Deploy workflow if it still publishes an older `main`.

## Check the live site

| Open | You should see |
|---|---|
| `https://zeedat.lk/api/health` | `"status":"ok"`: PHP and the files are right |
| `https://zeedat.lk/api/v1/site` | A long text: the database is connected |
| `https://zeedat.lk/backend/.env` | Forbidden, **never** your settings |
| `https://zeedat.lk/admin` | **Staff sign-in** |

## Set up the shop

1. **Website content > Contact and social media:** phone, email and WhatsApp number. Save and publish.
2. **Products:** brands first, then real products, prices, photos and stock, by hand or by CSV.
3. **Website content > Homepage:** choose featured products and turn off what you don't need, such as the newsletter.
4. **Settings:** choose the ways to pay, then tick **Accept orders on the website**.
5. Place one test order, send it on WhatsApp, find it under **Orders** and cancel it so the stock returns.

## Keep it running

- **Daily:** a cron job `php /home/ACCOUNT/public_html/backend/bin/console.php clean`.
- **Weekly, and before each release:** back up the database, `public_html/media`, `zeedat-private` and `public_html/backend/.env`. Keep a copy away from the server.
- **Emails:** turn on SPF and DKIM in cPanel > Email Deliverability.

## If something is wrong

| Problem | Usual cause |
|---|---|
| "Database setup required" | An old build from before the full store. Deploy again and reload with Ctrl + F5 |
| Site opens, but lists say "couldn't load"; `/api/v1/site` answers 500 | Wrong name, user or password in `.env`, the user is not added to the database, or `database.sql` was not imported |
| "500" everywhere | PHP older than 8.2. Read cPanel > Errors |
| `/api/v1/site` answers 404 | An old backend is still online: look at the last Deploy run |
| The shop opens, but staff sign-in says "Something went wrong" | Releases before 2026-12-11 needed `nd_pdo_mysql` (step 3): plain `pdo_mysql` can return numbers as text |
| Sign-in doesn't stay | The address is not `https://` |
| "This page could not be shown" | Reload once: an update may have been published while the page was open. If it returns, pass on the "Technical detail" line |
| Sign-in answers 401 | Wrong details, or no staff account for that email: step 4, or `password:set` |
| Image upload fails | The upload limits in step 3 |
| "Something went wrong" with a reference | Search for that reference in `public_html/error_log` or cPanel > Errors |

## What was tested

The released files were installed in this layout on a local Apache with HTTPS, PHP 8.2 and MariaDB 10.4, in production mode with an empty shop. The combined version has **not** run on Namecheap or through GitHub Actions yet.

## Not included yet

Card payments, order emails, the contact form, the newsletter, visitor statistics, and search-engine pages for single products (`#/` addresses).
