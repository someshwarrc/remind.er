# Remind.er

A personal follow-up tracker. Keep your own lists (contacts, products, anything) with custom columns, log dated
entries that combine list items, and get a home screen that brings each entry back 30 days later so you remember to
follow up. Invite-only: each person you add gets their own private lists and entries.

- Design: [docs/superpowers/specs/2026-12-05-remind-er-design.md](docs/superpowers/specs/2026-12-05-remind-er-design.md)
- Build plan: [docs/superpowers/plans/2026-12-05-remind-er.md](docs/superpowers/plans/2026-12-05-remind-er.md)

Stack: Next.js (App Router) on Vercel, Neon Postgres, Neon Auth (emailed sign-in code, invite only), MUI.

## Requirements

- Node.js 22 or newer
- A free [Neon](https://neon.tech) project
- A free [Vercel](https://vercel.com) account (for hosting)

## Environment variables

Copy `.env.example` to `.env.local` and fill in (`neon init` / `neon env pull` write the Neon ones for you):

| Name | What it is |
|---|---|
| `DATABASE_URL` | Neon pooled connection string (`-pooler` host). The app connects with node-postgres (`pg`), per Neon's advice for Vercel |
| `DATABASE_URL_UNPOOLED` | Neon direct connection string. `npm run db:migrate` uses it, as Neon advises for migrations |
| `NEON_BRANCH`, `NEON_BRANCH_ID`, `NEON_FUNCTION_HOST_SUFFIX` | Written by the Neon CLI; the app doesn't read them |
| `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL` | The branch's Neon Auth address. Written by `neon deploy` / `neon env pull` |
| `NEON_AUTH_COOKIE_SECRET` | Random secret (32+ characters) that signs the session cookie. Make your own; use a different one in production |
| `APP_TIMEZONE` | Your IANA time zone, e.g. `America/New_York`. Decides what "today" is. |

## One-time setup

1. **Neon:** install the CLI and sign in (`npm i -g neon`, `neon login`), then link this folder to your project.
   This writes `neon.ts`, a git-ignored `.neon`, and the Neon variables into `.env.local`:

   ```powershell
   neon init -y --no-agent-setup --org-id <org-id> --project-id <project-id> --branch production --services postgres
   ```

   For a separate dev database later: `neon checkout dev --create` (switches `.env.local` to the new branch).
2. **Neon Auth:** `neon.ts` declares `auth: true`; `neon deploy` turns it on for the linked branch and pulls its
   address into `.env.local`. Add `NEON_AUTH_COOKIE_SECRET` yourself.
3. Fill in `.env.local`, then create the tables:

   ```powershell
   npm install
   npm run db:migrate
   ```

   Prints `applied 001_init.sql` and `applied 002_owners.sql`; a second run prints `up to date`. Neon Auth must be on
   first: every list and entry belongs to a Neon Auth user.

## Run locally

```powershell
npm run dev
```

Open http://localhost:3000, enter your address, and type the code Neon emails you (from `auth@mail.myneon.app`;
check spam). The first sign-in creates your account. Then turn sign-ups off, so only people you add can get a code:

```powershell
neon neon-auth config email-password update --disable-sign-up
```

## Adding and removing people

Each person sees only their own lists and entries. Admins get a **Settings** page (top bar) listing everyone who can
sign in, with **Add person** (they then sign in with their address and an emailed code) and **Remove** (deletes their
account and all of their lists and entries; it cannot be undone). An admin cannot remove themselves there.

Make your own account an admin once, after your first sign-in. Find your user id in the Neon Console (Auth, Users),
then:

```powershell
neon neon-auth user set-role <user-id> --roles admin
```

Sign out and back in (or wait up to 5 minutes) for the Settings link to appear. The CLI does the same jobs:
`neon neon-auth user create --email friend@example.com` and `neon neon-auth user delete <user-id>`.

## Tests

```powershell
npm test
```

Tests run against an in-memory Postgres (PGlite) with the real migrations, so they need no database account.

```powershell
npm run test:neon
```

Smoke test of the real driver against the Neon branch in `.env.local`: bulk insert, an entry transaction, and a
rollback. It creates its own rows and deletes them afterwards.

## Deploy to Vercel

The Vercel project is connected to the GitHub repository: every push to `main` deploys to production. Functions run in
`sin1` (Singapore, next to the Neon project in `aws-ap-southeast-1`), set in `vercel.json`.

To set it up again from scratch:

1. Create the production tables: `npm run db:migrate` while `.env.local` points at the Neon `production` branch
   (`neon checkout production` switches it back).
2. Create the project and connect the repository (this also adds `VERCEL_OIDC_TOKEN` to `.env.local`):

   ```powershell
   vercel link --yes --project remind-er
   ```

3. Add the Production variables: `DATABASE_URL`, `NEON_AUTH_BASE_URL` and `APP_TIMEZONE` (Neon values from the
   `production` branch) and a new `NEON_AUTH_COOKIE_SECRET`, for example
   `vercel env add DATABASE_URL production --sensitive`. Preview deployments get no variables, so their builds fail
   until you add some.
4. Push to `main`, then let Neon Auth accept sign-ins from the live site and follow Neon's
   [production checklist](https://neon.com/docs/auth/production-checklist) (own email sender for reliable delivery,
   turn off localhost access):

   ```powershell
   neon neon-auth domain add https://<your-app>.vercel.app
   ```

The free Neon compute sleeps after 5 minutes idle and wakes on the next visit, so the first load after a break can take
about a second.

## Adding a database change

Add a new file to `db/migrations/` with a higher number (e.g. `002_add_x.sql`) and run `npm run db:migrate` against
each branch. Applied files are recorded in the `schema_migrations` table and never run twice.
