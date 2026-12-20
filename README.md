# ECOO Cleaning Services

Internal web app for ECOO Cleaning Services (Dubai): bookings, team, drivers, working hours, attendance, transport, finance and printable reports. English and Arabic (RTL).

It replaces the original single-file `legacy/index.html`, which kept all data in one browser's `localStorage`.

## Stack

| Part | Choice |
|---|---|
| Framework | Next.js 16 (App Router) + React 19 + TypeScript |
| Database | PostgreSQL (Neon via Vercel), Prisma 7 ORM + migrations |
| Files | Vercel Blob, **private** store (photos, ID documents, receipts), served only to signed-in users |
| Auth | Username + password (bcrypt), signed HTTP-only session cookie (JWT/HS256), roles |
| Hosting | Vercel |

## Roles

| Role | Can do |
|---|---|
| `OWNER` | Everything, plus managing users and importing old data |
| `MANAGER` | Everything except users and import |
| `STAFF` | Schedule, new/edit bookings, hours, attendance, transport, print day. No salaries, finance, documents or driver records |

Permissions are enforced on the server for every API call, not just hidden in the UI.

## Project layout

```
prisma/schema.prisma        Database tables
prisma/migrations/          SQL migrations (commit these)
prisma/seed.ts              Creates the first OWNER account
src/proxy.ts                Redirects signed-out visitors to /login
src/app/api/...             JSON API (auth, records, import, uploads, files, users)
src/lib/records.ts          All database reads/writes + per-collection permissions
src/lib/schemas.ts          Input validation (zod) for every write
src/lib/session.ts          Sessions and role checks
src/components/             UI: App shell, tabs, printable reports
legacy/index.html           The original app (local only, not in git: it contains its old password)
```

## Local development

Requirements: Node.js 20.9+.

```bash
npm install
cp .env.example .env           # then fill in the values
npx prisma dev --name ecoo -d  # optional: local Postgres without Docker (prints a DATABASE_URL)
npm run db:migrate             # create tables
npm run db:seed                # create the owner account from SEED_OWNER_* values
npm run dev                    # http://localhost:3000
```

Photo/document upload needs a real `BLOB_READ_WRITE_TOKEN` (get it with `vercel env pull .env` once the Blob store exists).

## Deploying to Vercel

1. Import the GitHub repo in Vercel (framework: Next.js).
2. In the project → **Storage**: create a **Neon Postgres** database and a **Blob** store with **Private** access, and connect both to the project. This sets `DATABASE_URL`, `DATABASE_URL_UNPOOLED` and `BLOB_READ_WRITE_TOKEN`.
3. In **Settings → Environment Variables** add `SESSION_SECRET` (long random string, see `.env.example`).
4. Deploy. The `vercel-build` script runs `prisma migrate deploy`, so tables are created/updated automatically.
5. Create the first owner once, from your computer:
   ```bash
   vercel env pull .env
   # add SEED_OWNER_USERNAME / SEED_OWNER_PASSWORD / SEED_OWNER_NAME to .env
   npm run db:seed
   ```
6. Sign in, open **👤 Users** to add the rest of the team.

## Moving data from the old app

1. On the phone/computer that has the data, open the old app → **📊 Reports** → **⬇ Backup**. This downloads `ECOO-backup-<date>.json`.
2. In the new app (as OWNER) → **⬆ Import** → choose that file → **Start import**.

Photos and documents embedded in the backup are uploaded to Blob storage automatically. Old record IDs are kept, so running the import again updates records instead of duplicating them.

## Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run typecheck` | TypeScript check |
| `npm run db:migrate` | Create a migration after editing `schema.prisma` |
| `npm run db:deploy` | Apply migrations (production) |
| `npm run db:studio` | Browse the database |
| `npm run db:seed` | Create the first owner |

## Security notes

- Never commit `.env` files; secrets live in Vercel environment variables.
- 5 wrong passwords lock an account for 15 minutes.
- Changing a user's role, password or disabling them signs them out everywhere.
- Writes from other websites are rejected (Origin check + SameSite cookies).
- Avoid storing passport/Emirates ID numbers; use expiry dates (the app warns when a visa expires within 30 days).
