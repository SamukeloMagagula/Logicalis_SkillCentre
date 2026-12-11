# SkillCentre — project notes for Claude

## Environment

**PHP is not installed on this machine.** Do not try to run PHP code
locally — no `php -l` lint, no `php -S` dev server, no CLI invocation.
PHP runs only on the deployment server; testing happens there after a
`git push`.

Safe local checks:
- JavaScript syntax: `node --check path/to/file.js`
- SQL migrations: read-only review, or let the server apply them
- Static review: grep, read files, review diffs

When a change needs testing, say so and let the user push and test on
the server rather than attempting to execute PHP here.

## Stack

- PHP + MariaDB backend (`includes/`, `api/`, root `*.php` files)
- Vanilla JS frontend (`app.js`, `js/`, `config.js`)
- No build step, no package manager, no test suite yet
- Tailwind + Chart.js + xlsx loaded from CDN in `index.php`

## Conventions

- PHP: `declare(strict_types=1)` at the top of every file
- All API endpoints use `includes/auth.php` + `includes/helpers.php`
- Database migrations are idempotent (`IF NOT EXISTS` / `IF EXISTS`)
- Frontend helpers go in `js/utils.js`; `app.js` is being split module
  by module to keep each file focused
