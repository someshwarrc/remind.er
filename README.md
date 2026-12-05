# Remind.er

A personal follow-up tracker. Keep your own lists (contacts, products, anything) with custom columns, log dated
entries that combine list items, and get a home screen that brings each entry back 30 days later so you remember to
follow up.

- Design: [docs/superpowers/specs/2026-12-05-remind-er-design.md](docs/superpowers/specs/2026-12-05-remind-er-design.md)
- Build plan: [docs/superpowers/plans/2026-12-05-remind-er.md](docs/superpowers/plans/2026-12-05-remind-er.md)

Stack: Next.js (App Router) on Vercel, Neon Postgres, Auth.js with Google sign-in locked to one address, MUI.

## Requirements

- Node.js 22 or newer
- A free [Neon](https://neon.tech) project
- A Google Cloud OAuth client
- A free [Vercel](https://vercel.com) account (for hosting)

## Environment variables

Copy `.env.example` to `.env.local` and fill in:

| Name | What it is |
|---|---|
| `DATABASE_URL` | Neon pooled connection string (use a `dev` branch locally, `main` in production) |
| `AUTH_SECRET` | Random secret for session cookies: `npx auth secret` |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | From your Google OAuth client |
| `ALLOWED_EMAIL` | The one Google address allowed to sign in. If empty, nobody can sign in. |
| `APP_TIMEZONE` | Your IANA time zone, e.g. `America/New_York`. Decides what "today" is. |

## One-time setup

1. **Neon:** create a project, then a `dev` branch. Copy the pooled connection strings for `main` and `dev`.
2. **Google Cloud console:**
   - OAuth consent screen: External, Testing, add your own address as a test user.
   - Credentials → OAuth client ID → Web application. Authorized redirect URI:
     `http://localhost:3000/api/auth/callback/google` (add the production one after deploying).
3. Fill in `.env.local`, then create the tables:

   ```powershell
   npm install
   npm run db:migrate
   ```

   Prints `applied 001_init.sql`; a second run prints `up to date`.

## Run locally

```powershell
npm run dev
```

Open http://localhost:3000 and sign in with the allowed Google account.

## Tests

```powershell
npm test
```

Tests run against an in-memory Postgres (PGlite) with the real migrations, so they need no database account.

## Deploy to Vercel

1. Create the production tables on the Neon `main` branch:

   ```powershell
   $env:DATABASE_URL='<main connection string>'; node scripts/migrate.mjs; Remove-Item Env:DATABASE_URL
   ```

2. Link and deploy (no GitHub needed):

   ```powershell
   npx vercel
   ```

   In the Vercel project settings, add the six environment variables for Production (`DATABASE_URL` = Neon `main`),
   then deploy to production:

   ```powershell
   npx vercel --prod
   ```

3. Add `https://<your-app>.vercel.app/api/auth/callback/google` to the Google OAuth client's redirect URIs.

The free Neon compute sleeps after 5 minutes idle and wakes on the next visit, so the first load after a break can take
about a second.

## Adding a database change

Add a new file to `db/migrations/` with a higher number (e.g. `002_add_x.sql`) and run `npm run db:migrate` against
each branch. Applied files are recorded in the `schema_migrations` table and never run twice.
