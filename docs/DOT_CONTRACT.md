# FAMILY GPT / Dot contract (P03)
Status: specification; live connector write/read verification deferred to P14.
- Use the owner's private Family spreadsheet, not GitHub. Never copy family data to source code.
- Dot is a research assistant. It may optionally collect findings weekly, or investigate a requested destination. No automatic booking, trip selection, or calendar confirmation.
- Initially append to RESEARCH only. One row per finding: id, title, category, place_id, summary, source_url, checked_at, status, created_at, updated_at, version.
- id: stable unique ASCII string 8–128 chars (e.g. UUID); reuse on retry, check for duplicate before appending. Do not overwrite old rows. category examples: event, place, weather, transport, operation. place_id optional if not known. source_url verified public HTTP(S) source. checked_at, created_at, updated_at UTC ISO 8601. status=new. version=1.
- Write literal text, not formulas. If no verified source, do not enter as confirmed information. Distinguish event dates from publication dates inside summary. Do not put children's names or other private data in external searches.
- GPT may help draft plans in chat; database edits to PLANS etc require explicit owner instruction. Do not fabricate completed trips or ratings.
- Do not edit the same row concurrently via the Sheets connector and GAS. GAS locks only serialize GAS writes. Prefer append-only research. Snapshot hashes detect direct edits even if no timestamp/version update.
- JOBS schema reserved. No job consumption or direct Dot API assumed. Actual polling capability must be tested.
## P14 verification
1. Owner configures GAS properties and initializes private tables.
2. Verify unauthenticated access denied; owner access succeeds.
3. GPT reads RESEARCH header; append one clearly labeled synthetic test item on owner's instruction; confirm UI refresh sees it; remove test item with owner's consent.
4. Dot independently performs same trial and reports success/failure. Only then enable weekly research.
5. Verify no duplicate ID, no plan status mutation, and data refresh after direct sheet append.
