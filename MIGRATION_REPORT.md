# Phase 3 legacy migration report · 2026-12-15

## Source snapshot

* Legacy production reference: `NateRecipesGPT`, Git HEAD `a5d5d36bffc5a521d22f21422e319a211f03520e`. Its working tree was dirty; migration inventory came from a read-only D1 SQL export, not from uncommitted source assumptions. No legacy file or deployment was changed.
* Sandbox reference: `nates-recipes-sandbox`, Git HEAD `5ca9957493277bfff7b8ea6066f36569cd427357` (clean). No sandbox file or deployment was changed.
* Legacy export: 477,021 bytes; SHA-256 `66bfe69d70c6fbe50d2f95cb09bd33c4d810e7e0814ae6a885c79492ad1b4e54`; SQLite integrity `ok`; foreign-key violations `0`.
* The source export and migration bundle are stored outside Git at `C:\Users\hodge\NateRecipesBackups\phase3-20261214\`.

## Inventory and mapping

| Source data | Exported | Production after restore |
|---|---:|---:|
| Recipes | 22 | 22 distinct recipe IDs |
| Recipe revisions | 27 | 27 immutable snapshots |
| Cooking notes | 0 | 0 |
| Receipts | 28 | archived as inert source-table rows; import receipts are separate |
| Commands | 25 | archived as inert source-table rows; none replayed |
| Collections | 1 with 5 members | membership and position retained in recipe snapshots |
| Ingredient rows | 454 | 457 normalized search index rows across histories |
| Ingredient aliases | 6 | represented by matching normalization aliases and exact rows in an archive |
| Pantry | source revision 6 | 38 items in the active pantry; source revision 6 archived |
| Recipe URLs | 22 | source IDs and slugs retained |
| Photo references/files | 0 / 0 | none imported |

The deterministic converter in `site/migrate-legacy.py` maps each source recipe version to a stable destination snapshot and child IDs. It retains source identity, slug, ordering, timestamps, collection membership and unmapped source JSON in per-version archives. It also archives source `aliases`, `receipts` and `commands` tables as inert raw rows; legacy commands were not replayed. The six ingredient aliases exactly match the production normalization alias set. `site/scripts/phase3-import.mjs` validates and packs the portable bundle. The final bundle manifest SHA-256 is `b0390414c6b90cf0639c87cd037c43b261978f5b9e5c58fc5f6acd625329bf28`.

## Import and reconciliation

The final production restore replaced the prior import in one D1 batch. The live response reported 22 recipes, 27 revisions, 31 archives and 457 product-index rows. Independent paginated reads confirmed 22 distinct recipe IDs, only `import` operations, 27 revisions, 31 archives, one pantry row and 457 product rows. The synthetic ID was absent. The three additional archives are `legacy-table:aliases`, `legacy-table:receipts` and `legacy-table:commands`; the pinned bundle contains 6, 28 and 25 source rows respectively. The active 38-item pantry matched its source archive (`pantry:1`, source revision 6). The imported pantry starts at destination revision 2; source revision 6 is preserved in its archive.

The isolated D1 rehearsal checked the pinned bundle, schema population, recipe/revision/archive/product totals, pantry-to-archive equality, legacy audit table archives and unauthorized restore denial. It passed against the final bundle. Phase 1 and Phase 2 regression suites, TypeScript checking and the Site build also passed. The import endpoint and its runtime secret were removed after success; there is no permanent bulk-restore route.

## Security and deployment

The Site audience is now public for reads. Unauthenticated `GET /api/search` returned HTTP 200 with 20 first-page results; anonymous `POST /api/pantry` returned HTTP 403. The Sites access policy has one owner (`hodge.nate@gmail.com`), no groups and no external visitors. MCP/application mutations still require both the verified Site owner identity and matching owner digest.

The temporary `MIGRATION_TOKEN_HASH` setting was removed (environment revision 9), and `/api/backup/restore` plus the one-time migration authorization logic were deleted from the final deployed source. The temporary importer helper was also removed from the Site repository. No recipe payload or SQL export is committed.

Final Site source: commit `08ee28243a0ea2819535255aa9292fba20227336`; saved Site version `appgprj_6b20514715fc8191831979654d9049ad~appgver_0e74c189eb3081919600088327fbebe3`; successful deployment `appgdep_6b20b59fa0b88191bd4113ba3a7beeba`; URL `https://nates-recipes.naterworks.chatgpt.site`. Sites version metadata confirms the deployed source commit. The GitHub root commit and matching `site/` tree are recorded in EVIDENCE.md.

## Remaining owner check and scope boundary

From ordinary ChatGPT conversations, verify the production plugin read-only on desktop and Android using OWNER_RUNBOOK.md. This authoring session exposes only the Sandbox plugin tools, so it cannot impersonate those ordinary conversations. No production recipe write is required for acceptance. The existing legacy Worker remains available and unchanged. Phase 4 cutover, legacy freeze or decommissioning has not been performed.
