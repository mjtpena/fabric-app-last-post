# Last Post (Day 3.8)

Compute and publish Christmas last-order dates per carrier service and region from transit calendars, carrier holidays, and warehouse capacity, hold the published promise steady, and watch open orders that are slipping past it.

![Screenshot](apps/last-post/docs/screenshot.png)


## This repository

```text
apps/last-post/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem & rules

Marketing often publishes one blanket date ("order by the 18th for Christmas"), ignoring regional ferry schedules, carrier holiday blackouts, and warehouse pick-pack backlogs. Last Post enforces five pure rules:

1. **Delivery date (`deliveryDate`)**: first warehouse-open ship day at or after the order (rolling past cut-off), plus `transitDays` business days skipping non-delivery days and carrier holidays.
2. **Last-order time (`lastOrderTime`)**: exact backward calendar search for the latest order minute whose delivery date is on or before `deliverBy`.
3. **Warehouse capacity backlog**: orders beyond a day's `capacityOrders` roll to the next open day, shifting projected ship dates.
4. **Public safety buffer & at-risk orders**: `publicLastOrderAt` is 1 business day earlier than `lastOrderAt`; open orders are flagged at risk when projected delivery plus `(transitMaxDays − transitDays)` falls after `promisedBy`.
5. **Promise governance**: published promises may move earlier at any time; moving later requires a 30+ character reason (logged); unpublishing is blocked.

## What it looks like

The home centrepiece is a brushed crimson enamel and warm brass **Pillar-Box Dispatch Board** SVG. December runs left-to-right across numbered day slots; each carrier service is a horizontal mail chute with a lit brass collection plate extending to its exact cut-off date and an engraved cast-iron `"LAST COLLECTION"` flap snapped shut beyond it, with stamped envelopes showing queued open orders. Five lenses (Days left, Region, Service tier, At-risk orders, Warehouse capacity), Operations/Marketing view-as switch, Today panel, and an accessible List matrix. Tools: **Dispatch board**, **Calendar desk**, **Date lookup**, **Stamp**, **Late bag**.

## Prerequisites

- Microsoft Fabric Apps workload enabled on a capacity workspace with Edit permission.
- Node 20+ (Node 24 recommended).

## Run locally

```bash
# From repo root
npm install
cd apps/last-post
npm run dev          # Demo mode with deterministic seed & persona switcher (port 5260)
npm run dev:fabric   # Connected to Fabric
```

## Deploy

```bash
cd apps/last-post
npx rayfin up --workspace-id <workspace-id>
```

## Seed

```bash
cd apps/last-post
npm run seed:fabric -- --admin-email you@org.com
```

## How it works

| Entity | Purpose | Row-level security |
| --- | --- | --- |
| `Service` | Carrier, region, transit days, cut-off, ship days | Read open; admin writes enforced in domain |
| `CarrierHoliday` | No-pickup / no-delivery / both blackout dates | Read open; admin writes enforced in domain |
| `WarehouseDay` | Open/closed flag, daily order capacity, cut-off | Read open; admin writes enforced in domain |
| `DeliveryPromise` | Published cut-off, public safe-by date, reason log | `claims.sub.eq(item.publishedBy)` on update; admin create in domain |
| `OpenOrder` | Customer order feed, service, promised date | Read open; authenticated create/update |

## Known limits

- Admin-only writes on `Service`, `CarrierHoliday`, `WarehouseDay`, and `DeliveryPromise` creation are enforced in `src/domain/store.ts` because Rayfin RLS checks `claims.sub` rather than app roles.

## Later

- Postcode-to-region lookup table for customer care.
- Automated carrier API holiday sync.

## Gallery

**Title:** 12 Days of Fabric Apps: Day 3.8 – Last Post

**Blurb:** Built for AI at Work, Last Post replaces guesswork Christmas cut-offs with a brushed crimson-and-brass pillar-box dispatch rack. Every carrier chute lights up to its exact backward-searched last-order date and snaps shut with an engraved Last Collection flap beyond it. Switch lenses to inspect warehouse backlog saturation, check stamped envelopes for at-risk orders, look up any customer order date in seconds, and govern published promises with mandatory audit reasons before moving a deadline later.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
