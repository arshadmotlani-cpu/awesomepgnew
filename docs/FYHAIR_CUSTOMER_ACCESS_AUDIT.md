# FYHAIR: staff access to customer data (audit and proposal)

Status: **proposal, not approved**. No access was changed. Audit date: 2026-12-23.
Based on code and the built-in role templates. Database role templates and per-employee overrides were not checked.

## Current access

Every role, including Staff, can reach every customer's phone numbers, history and balances.

The granular keys exist but cannot restrict anyone:
- `customers.view` implies phone, PII, history, balance and package credits (`src/workforce/permissions/implications.ts`).
- `customerFieldMask` treats `customers.view` or `customers.customer.view` as full view (`fieldProjection.ts`).
- `customers.history.view` is not read anywhere.
- Masking runs on the customer list only.

## Where data leaves the server

| Surface | Data | Check today |
|---|---|---|
| Customer list and profile | phone, history, balances | customer view permission |
| Appointments calendar (up to 200 customers) | phone, wallet, notes | appointment view |
| Loyalty hub and message outbox | phone | customer view permission |
| `/fyh/api/search`, `searchHairAction` | phone, invoices | login only |
| `/fyh/api/quick-sale/customers` | phone, wallet | login only |
| `listAvailablePackageServicesAction` | package credits | login only |
| Booking and POS customer lookups | history, dues, wallet, any customer ID | broad page permission |
| Invoice register export (up to 10,000 rows) | phone, amounts | billing page permission |

## Proposed permissions

| Key | Shows |
|---|---|
| `customers.view` | Name and last 4 digits of phone, enough to find and book |
| `customers.phone.view` | Full phone, WhatsApp, email |
| `customers.history.view` | Visits, invoices, notes |
| `customers.balance.view` | Wallet, dues, advance, points, lifetime spend |
| `customers.package_credits.view` | Remaining package sessions |
| `customers.export` (new) | Bulk download |

## Proposed defaults (owner to confirm)

| Role | Phone | History | Balances | Package credits | Export |
|---|---|---|---|---|---|
| Owner | yes | yes | yes | yes | yes |
| Manager | yes | yes | yes | yes | no |
| Biller | yes | yes | yes | yes | no |
| Receptionist | yes | yes | no | yes | no |
| Staff | no | own appointments only | no | own appointments only | no |

## Implementation order, once approved

1. Put permission checks on the login-only surfaces.
2. Mask on the server on every surface, including `walletBalancePaise`, `lifetimeSpendPaise` and `rewardPoints`.
3. Remove the implication and the full-view shortcut.
4. Update role templates and check stored templates and overrides.

## Found outside this audit (not fixed, needs a decision)

`topUpWalletAction`, `sellPackageAction`, `sellMembershipAction` and `createBridalAction` (`src/hair/actions/loyalty.ts`) require login only. Any staff login can call them, including adding any amount to a customer wallet.
