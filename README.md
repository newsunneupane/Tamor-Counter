# Tamor Counter

Counter management and daily daybook accounting for a single company.
Next.js (App Router), MongoDB, and a self-managed JWT cookie session.

## Setup

1. `npm install`
2. Create a MongoDB Atlas cluster. Transactions need a replica set, which Atlas provides.
3. In `.env.local` (see `.env.example`), set `MONGODB_URI`, `JWT_SECRET` and `SEED_ADMIN_PASSWORD`.
4. `npm run seed` creates the indexes and the first admin.
5. `npm run dev`, then open http://localhost:3000.

## Checks

`npm run typecheck`, `npm test` (uses a temporary in-memory MongoDB) and `npm run build`.

## Deploying to Vercel

Add `MONGODB_URI`, `JWT_SECRET` and `SESSION_TTL_HOURS` as environment variables,
and allow Vercel to reach the cluster in Atlas under Network Access.

## Layout

| Folder | Contents |
| :--- | :--- |
| `src/shared` | Types, constants and validation schemas used by both sides |
| `src/server` | Database, repositories, services, auth and HTTP helpers |
| `src/client` | API client, data hooks and components |
| `src/app` | Pages and API routes |

## Status

Done: login, roles, user management, products and stock, daybook and calendar, sales
counter, customers, credit and repayments, returns and reversals, expenses, and 19 reports
with PDF and Excel export, audit log viewer and security hardening. Next: deployment.

## Reversals

Only admins reverse, always with a reason. Money transfers, repayments, expenses, returns and
hand-typed stock entries can be reversed at any time: a matching negative entry is posted to
the open daybook, so closed days never change. A sale can be reversed on the day it was made;
later, record a return. On a credit sale a return comes off the customer's due before any
money is handed back.

## Checking the books

`npm run verify` reads the database and reports anything that disagrees: stock against its
movements, customer dues against the ledger, bills against their payments, closed days against
their records, and money or stock records without an audit entry. It changes nothing. Run it
while no one is posting.

## Reports

Filtered by Nepali (BS) dates; records keep AD dates. One report is limited to 3,000 rows
so a request stays within serverless limits. The PDF font in
`@expo-google-fonts/noto-sans-devanagari` covers English and Nepali. The BS conversion
tables end at 2089 BS.

Quantities are stored in thousandths of a unit (`*Milli`) and money in paisa (`*Paisa`),
both as integers.

## Caching

| Layer | What it does |
| :--- | :--- |
| Server (`src/server/cache`) | List reads use Next's data cache, shared across Vercel instances. API writes expire it at once; a 60s TTL covers changes made directly in the database. |
| Browser (SWR) | Pages arrive with their first results, then revalidate. Mutations refetch the affected lists. |
| Never cached | Sessions and permission checks, reports, and the stock reads made during a write. |

API responses are sent with `Cache-Control: no-store` so no CDN or browser keeps private data.
Choose a Vercel function region close to the Atlas cluster to keep requests fast.
