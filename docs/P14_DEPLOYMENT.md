# P14 deployment runbook
No deployment during development. Owner supplies repository-specific Actions secrets at P14, not in chat or commits.
- CLASPRC_JSON: clasp OAuth credentials; SCRIPT_ID: target Family script ID; optional DEPLOYMENT_ID for stable URL updates. Never use another project's script ID.
- Script Properties set privately: FAMILY_SHEET_ID, FAMILY_OWNER_EMAIL. Run setupFamily and setupFamilyPhotoFolder as owner, authorize required scopes.
- Deploy as USER_DEPLOYING, access MYSELF. Keep existing deployment IDs restricted; never publish anonymous endpoint.
- Verify signed-out access denied, owner login succeeds, data read/write and conflict behavior, private Drive photo, metadata backup/restore to copy, connector write/read and Dot append-only contract.
- Measure cold GAS load separately from cached authenticated relaunch and menu navigation; use mobile device and real network. Cache requires successful authenticated HTML shell first. No speed promise before measurement.
- PWA installable static shell / offline editing not implemented; evaluate only after live authenticated app works. No public data endpoints.
