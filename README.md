# Imaginum admin

The team panel for imaginum.in, hosted at admin.imaginum.in: leads, calls, applications, client projects and logins.

React 19, TypeScript, Vite and Tailwind, with the same look as the main site. The database and logins are on Supabase (project `imaginum-admin`, Mumbai).

```bash
npm install
npm run dev     # http://localhost:5180, uses the live database
npm run build
```

## How it stays fast

- The browser talks straight to the database in Mumbai. There is no server of ours in between.
- `admin_load()` returns everything in one request. The last copy is kept in the browser, so the panel opens before the network answers.
- Changes show immediately and save in the background (`src/store.ts`). If a save fails, the change is undone and a message says so.
- New data arrives every minute, and whenever you come back to the tab.

## Who can do what

| | Admin | Member | Client |
| --- | --- | --- | --- |
| Leads, calls, applications, projects | yes | yes | no |
| Create, reset and remove logins, delete projects | yes | no | no |
| Portal on imaginum.in | all projects | all projects | only their own |

These rules are enforced in the database (row level security), not only in this app.

Logins use `<username>@users.imaginum.in` inside Supabase. No email is ever sent to those addresses.

## What lives in Supabase

- Tables: `people`, `leads`, `calls`, `blocks`, `applications`, `projects`, `project_people`
- For the website: `submit_form` (saves a form, at most 8 an hour per visitor) and `busy_slots`
- Edge function `people`: creates, resets and removes logins

To copy the schema and function code here: `npx supabase link`, `npx supabase db pull`, `npx supabase functions download people`.

Booking times are listed in three places. Change them together: `src/lib.ts` here, `BookCall.tsx` on the website and `private.slots()` in the database.

## Deploy

On Vercel as its own project (preset Vite, no environment variables), with the domain admin.imaginum.in.
