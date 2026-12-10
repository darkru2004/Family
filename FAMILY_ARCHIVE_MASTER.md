# FAMILY — MASTER V1.2
Status: P01–P06 initial source implementation; live deployment deferred to P14. All later implementation is subject to this document.
## Purpose
Single-owner personal archive of family plans, trips, experiences and photos. The owner plans and decides. GPT assists with planning and recording; Dot collects optional research, never chooses or confirms trips. No family sharing or multi-user feature.
## Architecture
GitHub: source only (public during development per owner). No actual family data, spreadsheet/script IDs, secrets, tokens, photographs or private links in any commit. GAS: owner-only authenticated web app and Sheets operations. Google Sheets: canonical private data. Google Drive: private photo originals. GitHub Pages is a possible public static shell only; cross-origin authentication must be demonstrated before adopting it. Prefer same-origin GAS UI initially if secure external transport is not proven. Do not deploy as anonymous or public access to private data. No paid AI API. JSON only backup/restore.
## Speed
Render cached shell/data before network where supported; IndexedDB for private local cache with explicit clear option; no private data in shared/public caches. Batch reads/writes, lazy photos, pagination, stable IDs, idempotent operation IDs and revision/conflict handling. Sheet edits by GPT/Dot must be detected (do not rely solely on GAS onEdit). Sync must not mark unsaved changes as saved. No guaranteed cold-start latency; measure real mobile performance.
## Data contract
Dates ISO YYYY-MM-DD, timestamps ISO UTC, timezone Asia/Seoul. Stable IDs; created_at, updated_at, version where applicable. Preserve source and checked_at for research. Separate proposed, planned, confirmed, completed, deferred and canceled. Research cannot automatically become confirmed. Owner alone authorizes decisions.
Core tabs: SETTINGS, FAMILY, PREFERENCES, CALENDAR, PLACES, PLANS, PLAN_ITEMS, TRIPS, ACTIVITIES, REVIEWS, EXPENSES, PHOTOS, WISHLIST, RESEARCH, JOBS, AUDIT_LOG.
Dot: optionally weekly research by Wednesday; write to RESEARCH only until contract verified. JOBS may be polled only if supported; no assumption of direct Dot REST API. GPT can assist in planning and recording; no fabricated completed visits or evaluations.
## Roadmap
P00 repo/master; P01 GAS schema/data engine; P02 cache/sync; P03 GPT/Dot integration contract (live proof at P14); P04 home/calendar; P05 planning workspace; P06 research inbox; P07 trips/journal; P08 photos; P09 growth; P10 maps/stats; P11 reports; P12 backup/restore (not family sharing); P13 mobile performance; P14 one-time GAS deployment and live integration verification.
## Deployment
Single supermaster owns design/development. Source changes tracked in GitHub. Live GAS deployment and permissions must be verified separately. Never report deployment or connector capability without evidence. Initial setup may require owner to paste code and authorize GAS. No recurring secrets in client code.

## P01–P03 implementation checkpoint
- P01: schema initializer, explicit private spreadsheet configuration, MYSELF manifest and server-side owner verification, snapshot revisions from actual sheet contents, optimistic write etags, idempotent retry on matching content, field validation and formula-escape helper. No production DB change. Delete, relation checks and full audit remain for later phases. Direct connector writes must not race GAS writes; no cross-system atomicity.
- P02: authenticated GAS shell, serialized refresh/save client, table-level unchanged responses and opt-in IndexedDB cache module. Cache opt-in UI, offline pending writes, row-level deltas, pagination and real device speed verification not implemented yet. Initial shell is not a finished UI. Full table content is read for selected tables to detect direct connector changes; optimize for growth later.
- P03: docs/DOT_CONTRACT.md defines research-only append contract and live test protocol. No Dot jobs activated or production connector writes performed.
- Tests: 10 isolated V8 assertions on actual Data.gs owner and validation functions passed; reproducible Node unit file tests/data.test.cjs. GAS APIs, spreadsheet behavior, browser cache and live auth not verified. No GAS deployment before P14.
- P14 configuration: Script Properties FAMILY_SHEET_ID and FAMILY_OWNER_EMAIL; owner runs setupFamily. Use repository Actions secret CLASPRC_JSON for clasp deployment and private config for script/deployment identifiers. Do not activate deployment during development. Validate owner-only access before entering actual family data.

## P04–P06 checkpoint
- P04: mobile-responsive GAS shell with home, upcoming events, monthly calendar (Korea timezone, multi-day events), manual event editor, and settings. No external Google Calendar synchronization yet.
- P05: owner-authored travel plans, six lifecycle statuses, manual itinerary order, registered places and time fields; parent plan/place checks on server. No automatic plan confirmation or bookings. No deletion or drag reordering yet.
- P06: research inbox with new/saved/dismissed/all, source link, checked date, manual research entry, owner-confirmed editing and explicit draft creation. Research drafts are proposed only, no automated decision. No live Dot integration.
- Client uses textContent/DOM nodes, HTTP(S) links only, and explicit save/conflict handling. Session-only opt-in for device cache with clear button; persistent preference and offline write queue deferred. No private cache before authenticated shell loads.
- Tests: 9 calendar/draft/date helper assertions passed in isolated V8; actual browser URL support and rendering not exercised (runtime has no URL global). Node test file adds 3 URL cases (not executed in this environment). App/Data source syntax parsed. Browser interaction, GAS APIs, authentication, mobile layout, and performance remain unverified.
- All changes committed to main; no GAS deployment or spreadsheet mutation. Next P07–P09: trip journal, photo archive, family growth.
