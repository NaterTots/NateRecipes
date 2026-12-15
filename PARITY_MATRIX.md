# Legacy parity audit · 2026-12-14

The baseline is the deployed Worker plus the working tree where it differs from Git. GitHub HEAD and local HEAD agree in each reference.

* NateRecipesGPT at a5d5d36bffc5a521d22f21422e319a211f03520e is dirty. See LEGACY_DRIFT.txt for paths and file fingerprints. Migrations 0005–0007, pantry.ts and scale.ts are outside that commit. The public home linked Pantry, Groceries, Handoff and Review. This supports the newer navigation. No deployed build SHA was exposed. Local edits are candidates for parity, without assuming every edit is live.
* nates-recipes-sandbox at 5ca9957493277bfff7b8ea6066f36569cd427357 is clean. Exported HEAD:source via git archive. Retained Vinext, Worker, lockfile, Sites authentication convention, RPC discovery, JSON schemas, parser, edit switch, page structure and SQLite tests. Removed probes, fixture creation, reset and export routes. Replaced book storage. Sandbox device evidence stays separate.

|Legacy behavior and source|Phase 1 state|Remaining parity work|
|---|---|---|
|worker.ts, render.ts, style.css, fonts.css, ASSETS. Public library, search, recipe details, slugs, history and API|Read projection, paged cards and detail by ID. Private dispatch. MCP search supports aliases, tags and ingredients|Public audience test, slug redirects, browser filtering, history, accessibility and mobile visual comparison|
|model.ts, draft-schema.json. Title, subtitle, credit, yield, free times, tags, make ahead, photo path and alt|Typed optional metadata, originalTimes plus structured times, photos with asset IDs. Title ID independent of mutable text|Verify asset bytes, rights, rendering, time display and field lengths against real records only after approval|
|Ordered groups, instructions with lead, ingredients with form, preparation, qualifiers, store, pantry, aisle, canonical identity and min/max|Ordered arrays, scoped stable IDs, structured steps, reduced fractions, retained display lines and hints. Supports package, alternative and equivalence metadata|Map legacy canonical to canonicalName and maxQuantity to upper bound. Review limits without truncation|
|0001 recipes, revisions, notes, commands, receipts, cache_version. 0006 deletes related rows. 0007 recipe_urls|Immutable snapshots and actor-scoped receipts. Notes advance revision and carry date, type and revision. Deletion marker and slug reserved|Separate source mapping in archives by source and revision. Retain unknown fields privately. Never replay commands. Check what deletion left. No history, delete or restore tools yet|
|collections, collection_members, ingredients and aliases, Thanksgiving ordering|Per-recipe membership and position, recipe aliases, canonical ingredient search|Preserve empty collections, ingredient alias/form dictionary and ordering independently. Recipe aliases cannot substitute for ingredient aliases|
|client.ts, scale.ts, grocery.ts, pantry.ts, 0005. Local selection and meal plan, serving multipliers, rational conversions, buying guide, aisle sorting, pantry state, Keep text|Ingredient metadata only|Port exact aggregation, ingredientName, form separation, package scaling, pantry revision checks and Keep output with core.test.ts. Explain upper bound and count equivalents once|
|render.ts and print styles, scripts/pdf-check.py and browser checks|Basic responsive read page|Print, PDF, meal plan and Pixel checks deferred|
|auth.ts, handoff.ts, encoder.js, instructions.ts, OAuth, session, review and commit|Replaced for routine operations by Sites identity and five native tools|No draft links, OAuth data, sessions or pending command imports. Preserve original links for later cutover planning|
|wrangler.jsonc DB, assets, READ_LIMIT, WRITE_LIMIT, cachedRoute|New Sites DB, no shared bindings. Mutation limit and bounded inputs|Measure hosted usage, read throttling and cache behavior before public traffic|

The Phase 3 importer uses deterministic child IDs scoped by legacy recipe ID and original structural path, preserves IDs, timestamps and revision lineage, and archives each source revision. The Phase 3 section below supersedes the earlier pre-import notes.

## Phase 2 implementation map · 2026-12-14

The rows above capture Phase 1. This table tracks the Phase 2 work against the active legacy working tree. All new route names below are relative to the Site. Results follow in the verification section.

|Old surface and evidence|Phase 2 target|Verification|
|---|---|---|
|GET /, /api/search, /api/collections, src/worker.ts, scripts/browser.ts|Title, tag and multi-ingredient form, collection selection, ranked result cards, empty state and paging|Browser navigation, search order, matched/missing and collection tests|
|/recipes/:slug, /api/recipes/:id?revision, /history/:id, src/render.ts, src/scale.ts|Keep URLs, ID aliases and history, print/notes, scale, add to list, public data links|Browser, rename, restore and historical reads|
|/groceries, src/client.ts, grocery.ts, scripts/check-meal-plan.ts, tests/core.test.ts|Search/add/remove/clear meal plan, multipliers, persisted checks, pantry toggle, collection add, Keep and print|Shared fixture comparison, mobile browser and PDF checks|
|/pantry, /api/pantry, src/pantry.ts, scripts/test-pantry-browser.ts|Household list, add/remove, query preview, owner save and revision conflict|Authorization, persisted read and stale writes|
|style.css, fonts.css, scripts/pdf-check.py, scripts/compare-pixel.mjs|Original screen and Letter print styles, optional notes, long pagination|Real Chromium PDFs, narrow and wide browser|
|/review, /handoff, /instructions.md, /api/commit, auth/*, /api/session, handoff.ts, instructions.ts, auth.ts, scripts/owner-browser.ts|Retire draft editor, GitHub login and compressed drafts. Inert migration notice, native owner-only tools and Sites identity. No legacy payload accepted|No writes via old routes. Owner, forged identity and lifecycle tests|
|/robots.txt, cache_version and read/write rate limits, tests/integration.test.ts|Noindex, fresh reads, bounded API, rate controls|Headers, pagination and post-write visibility|
|scripts/restore-check.py, 0001–0007, static assets|Versioned owner backup with checksums and isolated restore|Corruption, existing destination and full reconciliation|

## Phase 2 verification · private version 3

|Surface|Implementation|Test and result|
|---|---|---|
|Home, filters and navigation|site/book/web.ts, catalog.ts, render.ts and public/style.css. Server-rendered GET forms, links, titles, tags, aliases, collection order, no-match reset and paging|PASS browser-parity.mjs desktop and 393px, live-browser.mjs private Chromium. Manual screen-reader review remains open.|
|Recipe display, links, history and notes|catalog.ts display projection, render.ts, client.ts, scale.ts. Current ID and original Phase 1 query links lead to the stable slug. Titles can change without breaking it. Grouped ingredients, bold leads, make-ahead, credits, source, optional photo and newest notes.|PASS phase2.mjs rename, older snapshots, restore, note ordering and tag search. PASS live synthetic links and histories. No original photos in the reference public folder or five starter fixtures. Production image inventory remains for approved migration.|
|Ingredient lookup|products index by canonical name, state and revision. Legacy approved aliases, partial matching, missing terms and stable tie breaks. Older pre-index rows use a bounded fallback.|PASS phase2.mjs ambiguous roast beef, chuck versus leftovers, exact/alias/partial order, missing eggs, step-only nutmeg. PASS private Chromium pears query. Direct Python query URLs returned edge 403.|
|Native lifecycle|site/app/mcp/domain.ts and service.ts. Five retained tools plus list_recipes, get_recipe_version, delete_recipe, restore_recipe. Metadata changes, group insertion/reordering/rename/removal, remove ingredient/step and set lead. Delete is recoverable. Restore advances history and retains notes.|PASS site/test.mjs, site/phase2.mjs, worker-test.mjs. Stable salmon and side, unchanged carrots with half-berbere note, replay, race, failed write rollback, stale delete, soft deletion, restore and nine-tool discovery. New native tools in an ordinary account chat await owner confirmation.|
|Meal plan and grocery output|book/client.ts, grocery.ts and pantry.ts. Device selection, collection add, scaling, per-item and pantry exclusion, reset, Keep and print. Original buying estimates separated from unrounded requirements. Different sized packs and unknown amounts remain distinct.|PASS browser-parity.mjs and phase2.mjs. Original and new engines match required amounts. Desktop/mobile-width selection, reload, exclusion and clipboard or fallback exercised. Actual Pixel Keep paste pending.|
|Pantry and web mutation boundary|book/web.ts and pantry.ts. Shared pantry list, query preview, revision check, same-origin custom header and exact two-part owner check. No public recipe writer. Old draft routes show notice and ignore input.|PASS site/phase2.mjs and worker-test.mjs owner write, non-owner, foreign Origin, conflict and inert legacy routes. Live private dispatch rejects anonymous POST.|
|Print and styling|Legacy public/style.css and fonts.css plus responsive fixes. Default Letter portrait, optional notes, checkbox grocery output.|PASS verify-print.py on ten Chromium PDFs. Five single-page cards, a three-page stress card, notes toggle and grocery exclusion.|
|Backup and asset handling|book/portable.ts, scripts/book.mjs, storage.mjs, restore.mjs, /backup, /export and /api/backup/validate. Owner-only download and dry-run upload, explicit isolated import. Compiled static photo inventory. Derived product index rebuilt.|PASS local Worker export, owner and anonymous checks, checksum corruption, restore and existing destination refusal. Owner download on hosted account pending.|
|Operations|Private no-store, X-Robots-Tag, same-origin content policy, /robots.txt, per-isolate read budget, global recipe write budget, additive migrations and atomic D1 batch.|PASS deployed private negative tests, migration and six-row comparison. Public audience and independent account tests waived by owner. No hosted rate guarantee across isolates.|

The existing Sandbox and Cloudflare legacy Site remain in service. No reference repository or legacy deployment was changed. The starter cards were used only for regression. Phase 3 migration is complete; Phase 4 cutover and retirement remain unapproved.

## Phase 3 migration parity · 2026-12-15

|Legacy model / behavior|Imported representation|Reconciliation|
|---|---|---|
|Recipe and revision IDs, slugs, created/updated timestamps, ordered ingredients and steps|Stable source recipe IDs/slugs, deterministic child IDs, immutable snapshots and import receipts|22 recipe IDs, 27 revisions; no synthetic IDs remain|
|Unknown source revision fields and history|One versioned raw archive per source revision|27 archives matched source revision count|
|Collections and member ordering|Per-recipe collection membership with ID, title and position|1 collection, 5 members represented|
|Ingredient amounts, ranges, units, canonical names, forms, preparation, pantry, store hints and aisles|Exact rational quantities, original display lines and structured metadata; product index per revision|454 source ingredient rows; 457 indexed rows across histories|
|Ingredient alias table|Production alias set plus an inert source-table archive|All 6 aliases match the deployed normalization list|
|Receipts and commands|Archived as inert source-table rows; commands were never replayed|28 receipt rows and 25 command rows archived|
|Pantry and provenance|38-item active pantry plus a source-revision archive|Destination revision 2; source revision 6 retained; active items match archive|
|Notes and photo assets|No source notes or photo references/files existed|0 notes, 0 photos; no placeholders added|
|Public read / owner-only mutation|Public Site policy; server-side owner identity and actor-digest check remains on all mutators|Anonymous search HTTP 200; anonymous pantry mutation HTTP 403; one owner, zero groups/visitors|
|Migration path|Checksum-pinned import route removed; runtime secret deleted after restore|No permanent bulk restore endpoint; existing owner backup/validation remains|

The final bundle manifest SHA-256 is `b0390414c6b90cf0639c87cd037c43b261978f5b9e5c58fc5f6acd625329bf28`. See MIGRATION_REPORT.md for export identity, live database reconciliation and deployment/source evidence. Owner read-only checks of the production plugin in ordinary desktop and Android conversations remain open.
