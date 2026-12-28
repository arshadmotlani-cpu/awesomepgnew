# Awesome PG staging

Permanent staging for Awesome PG lives at **https://staging.awesomepg.in**.

FYTECH Master Admin opens PG staging from **Staging → PG Software**:

- Customer website: `https://staging.awesomepg.in`
- Owner/Admin: FYTECH Client Login → `/pg/enter` on FYTECH Preview when `FYTECH_PG_IN_APP=1`, then bridge handoff to `/admin/fytech-bridge` here; or legacy `/admin/login` on this host.

**Tenant binding (no data import):** after `npm run db:provision:staging-pg-tenant` on FYTECH staging, set `APG_PLATFORM_ORGANIZATION_ID` to the printed `organizationId` on this Vercel Preview. PG rows created on staging new-product paths store `pgs.organization_id`. Match `FYTECH_PG_BRIDGE_SECRET` with FYTECH Preview.

Both surfaces share this staging database. Do not create a second staging site.

Production stays on `main` at https://www.awesomepg.in. Staging never uses the production PG database, production Blob store, or production auth secret.

## Workflow

1. Develop locally.
2. Merge or push the change to the Git `staging` branch.
3. Vercel builds `staging` and serves it on https://staging.awesomepg.in.
4. After the build is **Ready**, confirm the live site moved: open `/admin/login` (view source) and check `<meta name="apg-deploy-id" …>` starts with the latest `staging` commit SHA. If the page is stale, the domain alias may still point at an older deployment — assign `staging.awesomepg.in` to the newest **Ready** `staging` branch deploy (Vercel dashboard or `vercel alias set <deployment-url> staging.awesomepg.in` from the Awesome PG project).
5. The owner inspects staging.
6. Production `main` is updated only after the owner's explicit approval.

A push to `staging` must not deploy production. Do not merge `staging` into `main` until the owner approves that release.

## Isolation

| Resource | Staging | Production |
|---|---|---|
| Git branch | `staging` | `main` |
| URL | https://staging.awesomepg.in | https://www.awesomepg.in |
| PG database | dedicated Neon project `awesomepg-pg-staging` | production Neon project |
| Private Blob | dedicated staging store | production KYC store |
| Payments | `PAYMENT_PROVIDER=mock` | production provider |
| Auth secret | Preview-only `AUTH_SECRET` | Production `AUTH_SECRET` |
| Evidence files | `qa-evidence-staging/` synthetic files | `qa-evidence/` |

Preview PG variables must keep pointing at the staging database. The production Neon integration still creates a `preview/staging` branch of the production project and injects that URL as Preview `DATABASE_URL`. Staging deploys ignore that injected URL and use `PG_STAGING_DATABASE_URL` instead. The staging build runs `scripts/pg-staging-safety-gate.ts` and fails closed if the database host is missing, localhost, or the production host.

Never print connection strings. Confirm isolation by host hash only. Neon pooler and direct hostnames for the same endpoint are treated as one database.

## Safety gate

On the `staging` branch, `scripts/vercel-build.sh`:

- requires `DATABASE_URL` (or `POSTGRES_URL`)
- runs the PG staging safety gate
- fails the build if migrations fail

Local seed and migrate against staging:

```bash
npm run pg:staging:safety-gate
npm run db:migrate
PG_STAGING_WIPE=1 npm run pg:staging:wipe
npm run pg:staging:seed
```

These commands load gitignored `.env.staging.local`. They refuse the production host.

## Empty product (staging host)

**https://staging.awesomepg.in** runs the **new PG management product**: phone-first customer website plus full **business admin** (overview, PG management, residents, bookings, billing, finance links, website module). Staging uses the **Pg Product Admin** shell (not legacy APG OS chrome and not a website-only setup wizard). The database is **empty** until the owner creates real records — no legacy business import. Production repair routes (`/admin/system/*`, development-status, evidence) return 404 on this host. Customer booking and resident login routes stay gated until a later phase. Production `www.awesomepg.in` is unchanged.

The seed (`scripts/seed-pg-staging-empty.ts`) creates only one Super Admin (`STAGING_OWNER_EMAIL`, default `owner@staging.awesomepg.test`) and minimal website CMS rows (empty-product home copy). It does not copy production data or recreate the old two-PG synthetic fixture set. To clear legacy rows from the isolated staging database, run `PG_STAGING_WIPE=1 npm run pg:staging:wipe` then seed again.

Staging demo on **staging.awesomepg.in**: **Owner / Super Admin** only at `/admin/login`. Resident and staff demo roles are disabled until business data assembly is authorized.

Optional `STAGING_OWNER_PASSWORD` in `.env.staging.local` enables manual password sign-in. Legacy multi-role fixture seed remains in `scripts/seed-pg-staging.ts` (not used by `npm run pg:staging:seed`).

## Evidence and mail

Non-production hosts never serve packaged production `qa-evidence/` screenshots.

`RESEND_API_KEY` remains Production-only. Password-reset mail may not send on staging until a separate staging mail key is added. Do not copy the production mail key onto Preview.

## Migrations on a fresh staging database

`0115_payment_approval_allocations` is now registered in the PG journal so a clean database can create `payment_approval_allocations` before later migrations alter it.

`0139`, `0140` and `0141` are registered because the current schema expects those tables and the electricity late-fee waiver column.

`0132`–`0138` stay unregistered, matching production journal practice. Occupancy, electricity and room-change do not depend on re-applying those Room OS files.

`0159_website_studio` adds website branding, pages, revisions, nav, offerings, and announcements. It does not change bookings, invoices, deposits, beds, or KYC. Apply it on staging only until production is explicitly approved.

`0158_public_listing_contact_and_site_copy` is additive: nullable `pgs.contact_whatsapp` and one `site_public_content` row. Apply it on staging only. Do not run it against production as part of staging setup.

Do not run these journal repairs against production as part of staging setup.
