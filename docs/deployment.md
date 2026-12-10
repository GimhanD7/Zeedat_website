# Putting ZEEDAT online with cPanel (Module 18)

## 1. Make the files

On the computer with the project:

```bash
cd frontend
npm run release
```

This writes three files to `release/` (Git ignores the folder):

| File | What it is | Where it goes |
|---|---|---|
| `1-zeedat-app.zip` | The PHP API, database updates and the settings template | Your cPanel home folder |
| `2-public_html.zip` | The website visitors see | The website's folder, usually `public_html` |
| `3-database.sql` | Empty tables, basic settings and the store's categories | Imported once, in phpMyAdmin |

There are no sample products, sample people or passwords in them. The script stops if it finds any.

## 2. Check the hosting

- PHP **8.2** or newer 8.x, with `pdo_mysql`, `mbstring`, `fileinfo` and `openssl`.
- MySQL 8.0.16+ or MariaDB 10.4+.
- Apache or LiteSpeed with `.htaccess` (normal on cPanel).
- A domain with a working HTTPS certificate: **cPanel > SSL/TLS Status > Run AutoSSL**. Sign-in does not work without HTTPS.

Already have a website in `public_html`? Download a backup first (**cPanel > Backup**) and move the old files away.

## 3. Create the database

1. **cPanel > MySQL Databases** (or the Database Wizard). Create a database, for example `zeedat`. cPanel adds your account name: `account_zeedat`.
2. Create a user with a strong generated password. Keep the password for step 5.
3. Add the user to the database with **All privileges**.
4. Open **phpMyAdmin**, select the new empty database, then **Import > 3-database.sql > Go**.

Import this file only once, into an empty database.

## 4. Upload the files

In **cPanel > File Manager**, click **Settings** and tick **Show hidden files**.

1. Open the home folder (the one that contains `public_html`). Upload `1-zeedat-app.zip` and **Extract** it there. You now have `zeedat-app` **beside** `public_html`, not inside it.
2. Open `public_html`. Upload `2-public_html.zip` and extract it there. `index.html` must be directly in `public_html`.
3. Delete both zip files from the server.

```text
/home/account/
  zeedat-app/        private: API code, .env, repair photos
    backend/
    database/
  public_html/       public
    index.html  .htaccess  assets/  images/  logo/
    api/             passes requests to zeedat-app
    media/           uploaded product images
```

Site on an addon domain or subdomain? Use that domain's folder instead of `public_html`. It must be directly in the home folder, beside `zeedat-app`. If it is deeper, correct the path in `api/index.php`.

## 5. Enter the settings

1. Go to `zeedat-app/backend`. Rename `env-production.txt` to `.env`.
2. Edit it and replace every `CHANGE_ME`: the domain, database name, user and password, and your cPanel account name in the two folder paths.
3. Right-click `.env` > **Change Permissions** > `0600`.

## 6. Choose the PHP version

**After** extracting: **cPanel > MultiPHP Manager** (or **Select PHP Version**) > your domain > PHP 8.2 or newer. cPanel may write a few lines into `public_html/.htaccess`. Leave them there.

## 7. Create your owner account

**With cPanel > Terminal:**

```bash
php ~/zeedat-app/backend/bin/console.php migrate:status
php ~/zeedat-app/backend/bin/console.php staff:create --email=YOU@EXAMPLE.COM --first=NAME --last=SURNAME --role=owner
```

The first command must list every line as `applied`. The second asks for a password: at least 10 characters, with letters and numbers.

**Without Terminal:** in **cPanel > Cron Jobs**, add this command to run every minute, with a temporary password (no `%` or `'` in it) and your account name:

```bash
echo 'TEMPORARY-PASSWORD-1' | php /home/ACCOUNT/zeedat-app/backend/bin/console.php staff:create --email=YOU@EXAMPLE.COM --first=NAME --last=SURNAME --role=owner
```

After one or two minutes **delete the cron job**, sign in, and change the password from your profile menu straight away. If `php` is an old version there, use `/opt/cpanel/ea-php82/root/usr/bin/php`.

## 8. Check that it works

| Open | You should see |
|---|---|
| `http://yourdomain` | It changes to `https://` |
| `https://yourdomain/api/health` | `"status":"ok"`: PHP and the files are right |
| `https://yourdomain/api/v1/site` | A long text, not an error: the database is right |
| `https://yourdomain/zeedat-app/backend/.env` | An error page, **never** your settings |
| `https://yourdomain/#/admin` | The staff sign-in |

## 9. Set up the shop

In the admin, in this order:

1. **Website content > Contact and social media:** phone, email and WhatsApp number. Save and publish.
2. **Products > Brands**, then **Products:** your real products, prices, photos and stock, by hand or by CSV.
3. **Website content > Homepage:** choose the featured products. Turn off sections you don't need, such as the newsletter (sign-up is not connected). Publish.
4. **Settings:** choose the ways to pay, then tick **Accept orders on the website**.
5. Place one real test order, send it on WhatsApp, find it under **Orders**, and cancel it so the stock returns.

## 10. Keep it running

- **Daily clean-up.** Cron job, once a day: `php /home/ACCOUNT/zeedat-app/backend/bin/console.php clean`
- **Backups.** Every week, and before every update: the database (phpMyAdmin > Export), `public_html/media`, `zeedat-app/backend/storage` and `zeedat-app/backend/.env`. Keep a copy away from the server.
- **Password emails** need the address in `MAIL_FROM` to exist. Turn on SPF and DKIM in **cPanel > Email Deliverability**, or they may land in spam.

## Updating later

1. Back up the database.
2. Run `npm run release` and extract the two zips over the old files. Your `.env`, uploads and data stay: the zips never contain them.
3. Choose the PHP version again if the site shows PHP code or an error (the new `.htaccess` replaces cPanel's lines).
4. Run `php ~/zeedat-app/backend/bin/console.php migrate`. **Do not import `3-database.sql` again.**

## If something is wrong

| Problem | Usual cause |
|---|---|
| Blank page or "500" everywhere | PHP older than 8.2 (step 6). Read **cPanel > Errors** |
| Site opens, but lists say "couldn't load" | Database name, user or password in `.env`, or the user is not added to the database |
| "404" at `/api/health` | `public_html/api/.htaccess` is missing. Show hidden files and extract again |
| Sign-in doesn't stay | The address is not `https://` |
| Image upload fails | Wrong `MEDIA_PATH`, or the hosting's upload limit is below 8 MB (**MultiPHP INI Editor**: `upload_max_filesize` 8M, `post_max_size` 24M) |
| "Something went wrong" with a reference | Search for that reference in the error log (`public_html/api/error_log` or **cPanel > Errors**) |

## What the package was tested on

The zips were installed exactly like this on a local Apache with HTTPS, PHP 8.2 and MariaDB 10.4, in production mode with an empty shop. They have **not** been tried on a cPanel account yet, so do step 8 carefully.

## Not included yet

Card payments, order emails, the contact form, the newsletter, visitor statistics, and search-engine pages for single products (`#/` addresses).
