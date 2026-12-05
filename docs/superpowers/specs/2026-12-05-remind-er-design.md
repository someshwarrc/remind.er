# Remind.er — Design

Date: 2026-12-05
Status: Draft, awaiting approval

## Intent

A personal follow-up tracker. The owner keeps their own lists (contacts, products, anything), each with its own columns like a SharePoint list. They log dated entries that combine items from those lists ("Alex Chen · Widget Pro on Nov 3"). The home screen resurfaces each entry 30 days later so they remember to follow up. It feels like a scheduling tool (pick a date on a calendar, fill in what happened) with a reminder inbox on top.

Why: entries go stale silently. The dashboard's only job is to put "did I follow up on this?" in front of the owner at the right time, and let them clear it in one tap. The lists hold the details needed to act on it (a phone number, an email).

## Goals

- Lists are fully generic. The owner creates any list and defines its columns. Each list becomes a dropdown in the entry form with no code change.
- Lists can be filled in bulk: download a CSV template built from the list's columns, fill it in, upload it. Uploads are validated, including basic injection checks.
- Log an entry for any date in a few seconds, on desktop or phone.
- Home screen shows what is due for follow-up; one tap snoozes it (Reminded) or ends it (Delete).
- Works in a phone browser as well as desktop. Hosted, behind a login.
- Free to run.

## Non-goals (v1)

- Contacting other people (email, SMS, notifications to anyone). Possible later.
- Notifying the owner outside the app (email digest, push). Dashboard only. A daily email digest is the cheapest later add-on.
- Native mobile app.
- Times of day on entries. Date only.
- Sharing between users. Each person's lists and entries are private (see Users, 2026-12-06).
- Open sign-up. People get in only when the owner adds them.
- Editing an entry after saving (remove and re-add instead).
- Configurable reminder interval. Fixed 30 days.
- Column types beyond the five below (no Person, Link, Currency, multi-line). Changing a column's type after creation.
- CSV export of list data; upload preview step; updating existing items by upload (upload only adds).
- Data export / backups beyond what the host provides.

## Anti-goals (failures even if it "works")

- The app is unavailable or broken when the owner opens it on their phone (this ruled out hosts that pause free projects).
- Changing lists breaks history: renaming or hiding an item, or editing columns, must never corrupt or blank out past entries.
- A bad upload half-imports and leaves junk to clean up by hand.
- An upload smuggles in something harmful: SQL injection, script injection into the page, or spreadsheet formulas.
- A crowded phone screen where the due list is hard to scan.
- Losing a reminder or an entry to a mis-tap on a phone with no way back.

## Constraints

- Invite only. Sign-ups are off; an admin adds people by email on the Settings page (or `neon neon-auth user create`).
- Web only; must be usable at phone width (no horizontal page scroll) and on desktop.
- Free tiers only: Vercel Hobby (personal, non-commercial use) + Neon Free (1 GB per project, compute sleeps after 5 min idle and wakes on the next request).

## Approaches considered

### Platform (owner picked option 2)

1. **React + Supabase.** Least code; database and login built in; free. Rejected: free Supabase projects pause after ~7 days of low activity and must be restored by hand from the Supabase dashboard (long-paused projects can be deleted). A reminder app that is dead when opened on a phone fails its purpose. The paid plan ($25/mo) fixes it but breaks the free constraint.
2. **Next.js + Neon Postgres on Vercel. Chosen.** One codebase for pages and server code. Free. Neon's free compute sleeps when idle and wakes itself on the next visit (about a second of delay), so there is no manual restore and no deletion risk. Costs a bit more code than option 1 (login wiring, server routes).
3. **ASP.NET Core + React on Azure** (the owner's SelfBI stack). Familiar, but the most setup for a small personal app, and likely a small monthly cost past free limits. Rejected as too heavy.

### Storing custom columns (my call, owner to check)

1. **One JSONB `values` column per item, keyed by column id. Chosen.** One fixed schema; validation happens in one server function against the list's column definitions. Plenty fast at personal scale.
2. Real Postgres table per list, altered at runtime. Rejected: DDL from user input means building SQL identifiers from user text, which is exactly the injection surface this design avoids. Also makes migrations messy.
3. Entity-attribute-value rows (one row per item per column). Rejected: more joins and code than JSONB for no benefit at this size.

## Decided by the owner

- Lists are generic and owner-created, with **custom columns like SharePoint lists**. Only one column (the Title) shows up in the calendar.
- Column types: **Text, Number, Date, Yes/No, Choice**.
- **Bulk upload:** download a CSV template built from the list's columns, upload it filled in, with basic security / injection validation.
- An entry = a date + items picked from lists.
- Reminders are for the owner only, shown on the dashboard only.
- **Reminded** hides the entry for 30 days, then it comes back. Repeats until Delete.
- **Delete** stops all future reminders for that entry.
- Web app, used on phone and desktop; hosted with a login.
- Layout B: one home screen with the due list and the calendar together.
- Stack: Next.js + Neon Postgres on Vercel. Sign-in (changed 2026-12-06): Neon Auth emailed code, invite only, each user's data private.

## Calls made in the conversation (proposed, owner did not object)

- An entry picks at most one item per list; every list is optional, but at least one item is required. The entry also has an optional free-text note.
- Future dates are allowed. Every entry is first due 30 days after its date.
- Delete stops reminders but keeps the entry on the calendar as history.
- ✕ on an entry in the day panel removes the entry completely (for mistakes).
- Entry dropdowns are type-to-filter so long lists stay usable.
- Tapping a due card jumps the calendar to that entry's day.
- Hiding a list or item takes it out of the dropdowns but keeps its Title on old entries.
- Today is selected when the app opens. Due cards sort most-overdue first (`next_due_on` ascending, then `on_date`).
- Every list has a **Title** column: renamable (e.g. "Name"), not deletable, always text, always required. It is what shows in the calendar, dropdowns and due cards.
- Items have no built-in note; a note is just a Text column the owner adds.
- Columns can be added, renamed, marked required, and deleted (with a confirm, since it erases that column's data). Type is fixed at creation.
- In the day panel, tapping an entry expands it to show each item's full details (all columns).
- Upload is all-or-nothing; errors are listed with row numbers; rows whose Title already exists in the list are skipped, not errors.

## Calls made while writing this up (owner to check)

- **Undo snackbar** after Reminded and Delete, and a **confirm** before ✕ removes an entry. Reason: anti-goal of losing things to a phone mis-tap.
- **No editing** a saved entry in v1; remove and re-add.
- **Hidden lists/items cannot be un-hidden** in v1. Add a "show hidden" toggle if it's ever missed.
- **Owner's timezone in a setting** (`APP_TIMEZONE`) so "today" and "30 days" match the owner's calendar, not the server's.
- **Sign-in with an emailed code** (Neon Auth); no passwords stored. Replaced Google sign-in on 2026-12-06.
- **MUI** for the UI (the owner's choice on past projects); its free calendar, filterable dropdown and data grid fit this app directly.
- **Titles are unique within a list** (among visible items, ignoring case), on manual add/edit as well as upload. Reason: dropdowns show only the Title, so two "Alex Chen"s would be indistinguishable.
- **Adding a required column doesn't force a backfill.** Existing items stay as they are; "required" is enforced the next time an item is added, edited or uploaded.
- **Removing a Choice option leaves existing values alone.** Old items keep showing the old value; new edits must pick a current option.
- **Upload header matches by name, in any order**, ignoring case and surrounding spaces. Missing or unknown columns are an error.
- **Lists page has a Title search box and pages of 50 rows**, since uploads can make lists long.

## Screens

Mockups (approved unless noted): `.superpowers/brainstorm/789-1796490465/content/layout.html` (option B), `phone-and-lists.html` (phone home; its Lists page is superseded), `lists-columns.html` (Lists page with custom columns, column dialog, upload errors).

### Home (the only main screen)

Desktop: due list on the left, calendar on the right, selected-day panel under the calendar.
Phone: stacked in that order: due list, calendar, day panel. Top bar: app name, Home, Lists.

```
┌ Remind.er ─────────────────────────── Home  Lists ┐
│ Due for follow-up (3)    │  ‹ December 2026 ›      │
│ ┌──────────────────────┐ │  S  M  T  W  T  F  S    │
│ │Alex Chen · Widget Pro│ │        1• 2  3• 4 [5]•  │
│ │Nov 3 · 32 days ago   │ │  6  7  8  ...           │
│ │[Reminded] [Delete]   │ │ ┌ Saturday, Dec 5 ────┐ │
│ └──────────────────────┘ │ │Jordan Park · Widget ✕│ │
│ ┌──────────────────────┐ │ │New entry             │ │
│ │Sam Lee · Refill Pack │ │ │[Contacts ▾][Products▾]│ │
│ │Oct 2 · reminded once │ │ │[Note (optional)]     │ │
│ │[Reminded] [Delete]   │ │ │[Save]                │ │
│ └──────────────────────┘ │ └──────────────────────┘ │
└──────────────────────────┴──────────────────────────┘
```

**Due card:** title = the entry's item Titles joined by " · " (lists in creation order); line 2 = entry date + "N days ago", plus "reminded N×" once snoozed; the entry note in small text if present. Buttons: Reminded, Delete. Tapping the card body selects that date in the calendar.

**Calendar:** month view with prev/next; a dot on days that have entries.

**Day panel:** the selected date's entries (item Titles joined + note), each with ✕ to remove. Tapping an entry expands it to show, per item, the list name and every column value. Below: new-entry form with one type-to-filter dropdown per visible list (creation order) showing item Titles, a note field, and Save. Save requires at least one item.

**Empty states:** no lists yet → the home screen points to the Lists page. No due entries → a short "Nothing to follow up on" line.

### Lists

Desktop: list names in a left sidebar (+ New list); the selected list as a table, Title column first (marked ★), then the other columns in order, each header showing its type. Toolbar: **+ Item**, **+ Column**, **Template** (download), **Upload CSV**, and a Title search box. Pages of 50 rows.

Phone: a list picker at the top, items as cards (Title bold, other non-empty values in one small line), **+ Item**, and a ⋯ menu for column, template and upload actions.

- **New list:** asks for the list name and the Title column's label (default "Title").
- **List menu:** rename, hide.
- **Item:** click a row (or card) to edit it in a form generated from the columns: Text → text field, Number → number field, Date → date picker, Yes/No → checkbox, Choice → dropdown. The form also has **Hide item**.
- **Column header menu:** rename, toggle required, edit choices (Choice only), delete (confirm). The Title column offers rename only.
- **+ Column dialog:** name, type (Text, Number, Date, Yes/No, Choice), choices (Choice only, at least one), required.

## Columns and values

| Type | Stored as (JSON) | Form input | CSV input accepted |
|---|---|---|---|
| Text | string | text field | any text (see validation) |
| Number | number | number field | optional `-`, digits, optional `.` + digits; no thousands separators |
| Date | `"YYYY-MM-DD"` string | date picker | `YYYY-MM-DD`, must be a real date |
| Yes/No | boolean | checkbox | `yes/no`, `y/n`, `true/false`, `1/0` (any case); empty = no |
| Choice | string (one option) | dropdown | one of the options, any case; stored in the option's own casing |

Empty cell / empty field = value absent (key not stored). Required columns reject absent values (Yes/No is never absent; empty means no).

Column rules: name required, at most 60 characters, unique within the list ignoring case (including the Title label), and subject to the same formula-character rule as values (so template headers are safe too). Choice options: 1 to 50 per column, each at most 100 characters, unique ignoring case.

## Validation (one server-side function used by forms and uploads)

Every write of an item (form add, form edit, upload row) runs through the same server function that checks values against the list's current column definitions. Client-side checks are only for convenience.

- **Title:** required, trimmed, at most 200 characters, unique within the list among visible items (ignoring case).
- **Text values:** single line, trimmed, at most 1,000 characters, control characters (tabs and line breaks included) stripped.
- **Formula rule (Title, Text values, column names, Choice options):** reject a value starting with `=` or `@`; reject a value starting with `+` or `-` unless the rest is only digits, spaces and `()-.` (so `+1 555 0100` and `-5` pass). Reason: blocks spreadsheet formula injection if the data is ever opened in Excel.
- **Typed values:** as in the table above; anything else is an error naming the column and the expected format.
- **SQL injection:** all queries are parameterized. User text never becomes part of SQL text, including column names (they live in data, never in identifiers).
- **Script injection:** the UI renders all user text as plain text through React. No raw-HTML rendering anywhere.

## CSV template and upload

**Template download:** UTF-8 with a byte-order mark (so Excel shows non-English characters correctly), one header row: the Title label then the other columns in order. No example rows. Filename: list name slugified + `-template.csv` (e.g. `contacts-template.csv`).

**Upload:**

1. Server receives the file (the owner must be signed in, like every route).
2. Reject if: larger than 1 MB, more than 5,000 data rows, contains NUL bytes, or is not valid UTF-8 (a leading byte-order mark is fine). Parse with a real CSV parser (quoted fields, commas and newlines inside quotes), never by splitting strings.
3. Header must contain exactly the list's column names (Title label included), matched ignoring case and surrounding spaces, in any order. Missing or unknown columns → error, stop.
4. Validate every row with the shared validation function. Collect all errors as `Row N · Column: message`, with N as Excel shows it (header = row 1). Show up to the first 50, plus a count of the rest.
5. Rows whose Title matches an existing visible item, or an earlier row in the same file (ignoring case), are skipped and counted, not errors.
6. If there are any errors: nothing is saved; show the error list. Otherwise: insert all remaining rows in **one transaction** and show "N added, M skipped as duplicates".

Uploads only add items; they never update or hide existing ones.

## Reminder rules

Constant: `FOLLOW_UP_DAYS = 30`.

| Event | Effect |
|---|---|
| Entry created for date D | `next_due_on = D + 30` |
| Reminded tapped on day T | `next_due_on = T + 30`, `remind_count += 1` |
| Delete tapped | `next_due_on = NULL` (reminders off for good) |
| Undo (after Reminded or Delete) | restore the previous `next_due_on` and `remind_count` |
| Entry removed (✕, after confirm) | row deleted |

An entry is **due** when `next_due_on IS NOT NULL AND next_due_on <= today`.

"Today" is the local date in the `APP_TIMEZONE` env var, computed on the server. Not UTC. One zone for every user: invited people are assumed to share the owner's zone; a per-user zone is a later add-on.

## Data model (Postgres)

```
lists
  id           uuid pk
  name         text not null
  title_label  text not null default 'Title'
  hidden_at    timestamptz null
  created_at   timestamptz not null default now()

list_columns
  id          uuid pk
  list_id     uuid not null -> lists.id
  name        text not null
  type        text not null check (type in ('text','number','date','yesno','choice'))
  required    boolean not null default false
  options     text[] null              -- Choice only
  position    int not null             -- display / template order
  created_at  timestamptz not null default now()

items
  id          uuid pk
  list_id     uuid not null -> lists.id
  title       text not null
  values      jsonb not null default '{}'   -- { "<list_columns.id>": value }
  hidden_at   timestamptz null
  created_at  timestamptz not null default now()
  unique (id, list_id)                          -- target for the composite FK below
  unique index (list_id, lower(title)) where hidden_at is null

entries
  id            uuid pk
  on_date       date not null
  note          text null
  next_due_on   date null              -- null = reminders stopped
  remind_count  int not null default 0
  created_at    timestamptz not null default now()

entry_items
  entry_id  uuid not null -> entries.id on delete cascade
  list_id   uuid not null
  item_id   uuid not null
  primary key (entry_id, list_id)                         -- at most one item per list per entry
  foreign key (item_id, list_id) -> items (id, list_id)   -- item really belongs to that list

index on entries (next_due_on) where next_due_on is not null
index on entries (on_date)
```

- Lists and items are never hard-deleted (only `hidden_at`), so `entry_items` references always resolve.
- Deleting a column deletes its `list_columns` row and removes its key from every item's `values` in the same transaction. Entries are unaffected (they reference items, and show Titles).
- `lists.owner_id` and `entries.owner_id` (not null) reference Neon Auth's `neon_auth."user"(id)` with `on delete cascade`; columns and items belong to their list, entry_items to their entry. Removing a user removes all of their data. Every query is scoped by the signed-in user's id; another user's id behaves like an id that does not exist.
- Column-name uniqueness is checked in the server function (it spans `title_label` and `list_columns.name`).

## Users (changed 2026-12-06)

The owner asked for multiple users: each person's lists and entries private, people added by invite only (no open sign-up). This replaces the single-user design.

Admins (Neon Auth role `admin`; the owner's account) get a Settings page listing everyone who can sign in, with Add person (by email, no password; they sign in with an emailed code) and Remove (deletes the account and, by cascade, all of their data; confirm first; never yourself). It calls Neon Auth's admin API with the admin's own session, so Neon Auth enforces the role as well as `requireAdmin()`. Other people do not see the link and are sent home from the page.

## Auth

Neon Auth (Managed Better Auth) with emailed one-time codes; users and sessions live in the `neon_auth` schema. Sign-ups are off on the branch, so only people the owner adds can get a code. Every page and every server route/action, including template download and upload, starts with `requireUser()`, which returns the signed-in, verified user's id (or redirects to sign-in) and passes it to every repo call.

## Stack and hosting

- Next.js (App Router, TypeScript) on Vercel Hobby.
- Neon Postgres (free).
- UI: MUI. MUI X `DateCalendar` (free) for the month view, MUI `Autocomplete` for type-to-filter dropdowns, `Snackbar` for Undo, and a table for list items (MUI X Data Grid community edition or MUI `Table` + `TablePagination`; builder's choice).
- A maintained CSV parsing library for uploads.
- Env vars: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `APP_TIMEZONE`.

## Testing

- Unit tests for the reminder date logic (create, Reminded, Delete, Undo, due check across month boundaries and the timezone).
- Unit tests for the shared value validation: each column type (valid and invalid), required, Title uniqueness, the formula rule (including `+1 555 0100` passing and `=cmd`, `@x`, `-2+3` failing), control-character stripping, length limits.
- Unit tests for upload: header matching (order, case, missing, unknown), size/row/NUL/encoding rejection, duplicate skipping (existing and within-file), all-or-nothing on any error, quoted fields with commas and newlines.
- Manual pass at phone width (~375 px) and desktop before calling v1 done.

## Left to the builder

- Database access layer (e.g. Drizzle vs plain SQL with the Neon driver) and migration tooling.
- Server Actions vs route handlers; project folder layout.
- Which CSV parser; which table component.
- Visual styling within MUI defaults; week start day; exact copy.
- How the calendar loads entry dots (per visible month is the obvious fit).
- Git repo setup (the project folder is not a repo yet; `.superpowers/` goes in `.gitignore`).
