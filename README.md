# ZEEDAT

Online store for smartphones, computers, accessories and gaming products, with optional repair services: a React storefront and staff admin, a PHP REST API and a MySQL database.

The products, prices, orders and people in the development data are samples. Card payments, the contact form, the newsletter and order emails are not connected, and the site has not been deployed yet.

## Requirements

- Node.js 20.19+ or 22.12+ with npm
- PHP 8.1+ with `pdo_mysql`
- MySQL 8.0.16+ or MariaDB 10.4+ (XAMPP has both PHP and MariaDB)

## First setup

On Windows with XAMPP, use `C:\xampp\php\php.exe` for `php`.

1. Start MySQL. Create an empty database and a database user with a password.
2. Copy `backend/.env.example` to `backend/.env` and fill in the `DB_*` values. With `APP_ENV=local`, `DB_PASSWORD` may stay empty (XAMPP's `root` user has no password); in production it is required.
3. Create the tables, add the sample data and choose passwords of your own:

   ```bash
   php backend/bin/console.php migrate
   php backend/bin/console.php seed
   php backend/bin/console.php password:set --email=owner@example.com      # staff
   php backend/bin/console.php password:set --email=customer@example.com   # customer
   ```

4. Install the frontend: `cd frontend`, then `npm ci`. Copying `.env.example` to `.env` is optional: the defaults work.

## Start

Use two terminals, both from the project folder:

```bash
php -S 127.0.0.1:8000 -t backend/public backend/public/index.php
```

```bash
cd frontend
npm run dev
```

- Store: http://127.0.0.1:5173
- Admin: http://127.0.0.1:5173/#/admin

PHP's built-in server is for development only.

To work on the interface without PHP or a database, set `VITE_DATA_SOURCE=sample` in `frontend/.env`. The site then uses made-up records in the browser.

## Test

```bash
cd frontend
npm test
npm run build
cd ..
node --test "backend/tests/*.test.mjs"   # starts its own temporary database
```

## Put it online

A push to `main` publishes to zeedat.lk. Set up the server first: [docs/deployment.md](docs/deployment.md).

## Folders

| Folder | Contents |
|---|---|
| `frontend/` | React 19, Vite, JSX. `src/services/` is the only part that talks to the API |
| `backend/` | PHP API. Only `backend/public/` may be reachable from the web |
| `database/` | Migrations, generated schema, sample data |
| `docs/` | One page per area |

## Documentation

Start with [architecture](docs/architecture.md). Then: [integration](docs/integration.md), [API](docs/api.md), [database](docs/database.md), [admin](docs/admin.md), [website content](docs/cms.md) and [design system](docs/design-system.md). Rules for contributors and agents are in [CLAUDE.md](CLAUDE.md).

Never commit `.env` files. Every `VITE_*` value is public.
