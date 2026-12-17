# Phase 3 complete · 2026-12-15

Production Site: [Nate’s Recipes](https://recipes.naterworks.chatgpt.site) · plugin **Nate’s Recipes** · slug `nates-recipes`.

The legacy recipe set has been imported into the permanent Site. The Site is public for reads; recipe mutations remain limited to the verified owner account. The old Cloudflare Worker and both reference repositories remain intact. No Phase 4 work has started.

| Checkpoint | Result |
|---|---|
| Phase 1 production foundation | PASS · native MCP tools, persistent D1, stable IDs, targeted mutation, concurrency and duplicate safeguards |
| Phase 2 catalog and shopping | PASS · search, history, pantry, grocery list, print and portable recovery |
| Phase 3 source inventory and conversion | PASS · source SQL integrity and foreign keys; checksum-pinned export and deterministic conversion |
| Phase 3 isolated regression | PASS · 22 recipes, 27 revisions, 31 archives, 457 ingredient index rows; retry and unauthorized restore checks |
| Live production restore | PASS · 22 recipe IDs, 27 revision rows, 31 archival rows, 1 pantry row, 457 product rows; synthetic records absent |
| Public read and anonymous write denial | PASS · unauthenticated `/api/search` returned HTTP 200; anonymous pantry mutation returned HTTP 403 |
| Owner access policy | PASS · public audience; one allowed account, Nate Hodge (`hodge.nate@gmail.com`), no groups or external visitors |
| Temporary migration path and secret | REMOVED · restore route removed from deployed source; `MIGRATION_TOKEN_HASH` removed from Site environment (revision 9) |
| Ordinary ChatGPT production-plugin conversations | OWNER CHECK · verify the production plugin in fresh desktop and Android chats; instructions in OWNER_RUNBOOK.md |
| Legacy deployment | UNCHANGED · remains available; cutover and retirement are not part of this approval |

The final bundle SHA-256 is `b0390414c6b90cf0639c87cd037c43b261978f5b9e5c58fc5f6acd625329bf28`. The original SQL export SHA-256 is `66bfe69d70c6fbe50d2f95cb09bd33c4d810e7e0814ae6a885c79492ad1b4e54`. See [MIGRATION_REPORT.md](MIGRATION_REPORT.md), [PARITY_MATRIX.md](PARITY_MATRIX.md), [EVIDENCE.md](EVIDENCE.md) and [OWNER_RUNBOOK.md](OWNER_RUNBOOK.md).

Current deployed Site source commit: `ae13a9dd306609f88e41fc24cbbc18eb177e094b`; saved version `appgprj_6b20514715fc8191831979654d9049ad~appgver_e8235086f10c8191b25bc9dfc2def3be`; deployment `appgdep_6b24451988f881919104d6fe428d8b40` succeeded with MCP enabled. Source tree `816ccc6147a84a808ef3e117d6cb21ff5f5c124f` matches the deployed Site repository tree. Print ingredients in one, two or three columns based on list length; the 24-item Beef Barley Soup recipe now fits on one Letter page.

## Phase 3 approval gate

Owner verification remains: connect **Nate’s Recipes** in ChatGPT, then run read-only discovery and retrieval from ordinary desktop and Android conversations. Report any missing tool, wrong recipe count or access failure. Do not repeat synthetic writes, import the legacy data again, change the legacy Worker or begin cutover/decommissioning without a new approval.
