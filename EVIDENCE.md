# Phase 1 evidence · 2026-12-14

## Initial release identity (v1)

* Production repository NaterTots/NateRecipes confirmed private by GitHub API. Sources pinned in PARITY_MATRIX.md. GitHub site/ tree **dda17bfb619133ce84b42d494240ac0d7ba7664b** matches the 122-file Sites source commit **d303e252ba03fcd0654cef820c7d3bb20028e470**. Check with git rev-parse HEAD:site. Deployment authority is the native Sites version, independent of GitHub.
* Project appgprj_6b20514715fc8191831979654d9049ad. Saved version appgprj_6b20514715fc8191831979654d9049ad~appgver_6d9b9f87f76481919f6cfe21427d3a21 returned that source SHA. Deployment appgdep_6b2052fabaf88191b856019eaf6160ce succeeded at 20:35:14 UTC, env revision 1, MCP enabled, https://nates-recipes.naterworks.chatgpt.site.
* Local release.tar SHA-256 33294d589e6a15f875b485d079bd407260f1bde03d34cada2aa77c47a29a2176. Sites archive metadata content hash 59bdaec96cee54da2ff6cfe7efe3d62954fdc9893552b54cb8203db44c1d13fc differs. Verification uses the native version’s source SHA and Git tree. No claim of byte-identical hosted archive.
* Nate's Recipes plugin_asdk_app_sites_0505e903fa6081918b706b0fa80778c2 reported already installed. Permissions returned resource.invoke, email and offline_access, default action policy unchanged. This authoring chat lists only Sandbox recipe tools. No production native call claimed.
* Owner-only access list, one owner, no guests or groups. RECIPE_OWNER stored as a secret from the verified owner entry. Dispatch must authenticate and overwrite caller identity headers. The service requires a Site user ID and matching verified email. Never serve this Worker directly behind an untrusted identity proxy.

## Checks

|Surface|Result and limits|
|---|---|
|Legacy live read-only|PASS. GET /, /groceries, /pantry, /review and /api/search?q=test returned 200. No mutation attempted. See LEGACY_DRIFT.txt.|
|Node 22.23.3 on Windows|PASS. Default Node 20 missed Rolldown Windows binding. Reinstalled lockfile using Node 22 npm ci --include=optional. TypeScript noEmit, node test.mjs and Sites Vinext build passed. Only / and /mcp application routes.|
|SQLite synthetic regression|PASS. Nine revisions after tests. Five schemas, Unicode, mixed, decimal, range, count, missing unit, 400ml, package, invalid denominator, duplicate normalized title/source and token order, intentional variant, changed request conflict, paging, targeted changes, stale race, partial edit failure, forced insert failure then retry. Fresh restore matched all rows, integrity_check ok and note replay matched.|
|Miniflare built Worker|PASS. Empty anonymous list, five-tool listing, simulated signed-in different email denied a valid create, simulated owner wrote synthetic pears, anonymous detail displayed title without request ID, hints or owner email. Platform dispatch is outside this test.|
|Hosted private|PASS. Sites DB tables revisions and archives. Zero revisions before and after checks.py. Anonymous root, export, import, delete, restore 401. Direct JSON-RPC to each writer with empty arguments anonymous and fake identity 401, foreign Origin 403. These are perimeter checks only.|
|Outstanding|NOT RUN ordinary device calls, actual non-owner, hosted public reads, public identity spoof resistance and hosted export/restore. Keep audience private.|

## Reproduce

Use Node 22.23.3. From site run npm ci --include=optional, node test.mjs, npx tsc --noEmit and npm run build using the portable Sites profile. From repository root run node worker-test.mjs and python checks.py https://nates-recipes.naterworks.chatgpt.site while private. The latter requires Python 3 and sends negative probes only. Local export commands are in OWNER_RUNBOOK.md.

For another release open the same project using Sites source workflow in an isolated checkout. Compare native HEAD tree with git rev-parse HEAD:site before changes. Reconcile any drift first. Generate new schema migrations with npm run db:generate, never edit an applied migration. Run checks and build, package through Sites, publish the returned commit and archive privately and verify get_site_version source and deployment status. Import the exact native tree under site/ and compare tree IDs again. GitHub pushes alone do not deploy.

## Service contract and limits

Transport calls the shared service. Successful writes contain receipt, changed IDs and fields, URL, revision and warnings. Actor digest and request ID identify the receipt. Canonical validated payload and operation bind the digest. A single conditional insert advances the sequence with snapshot and receipt. A racing loser rereads and revalidates. Notes advance the recipe revision. Arrays preserve order. Initial child IDs are scoped to the immutable recipe ID and original path. Later additions use UUIDs. Private archives are reserved for versioned legacy provenance.

* unauthorized — check owner connection. validation_error — fix the indicated input. not_found — search again.
* possible_duplicate — inspect candidates. Only explicitly requested variants opt in. revision_conflict — reread before changing intent or resolving reused keys. retryable_error — inspect state and retry identical arguments and request ID after backoff. Never convert an edit to a create.
* Bad JSON returns 400, Origin or wrong MIME 403, over 64 KiB 413, unknown RPC method -32601. Recipe snapshot ceiling 60,000 bytes. 30 writes per minute. Search and duplicate checks scan current snapshots, so profile and index before real volume. No independent public read throttle yet. Numeric hints are subject to JSON number precision. Prefer exact display lines and string fractions.
* [OpenAI Sites limits](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites) list Plus hosting and 10 GB per database. Check Settings → Usage for remaining allowance. No account meter was available here. [Site plugin instructions](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites) and [plugin management](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt) inform the owner steps.

## Device acceptance / 2026-12-14 / Step 1 PASS

Owner confirmed Step 1 in ordinary desktop and Android chats. Subsequent read-only inspection of hosted D1 found exactly two create_recipe revisions with successful receipts matching recipe and request IDs.

|Title|Recipe ID|Revision|Honey ID|
|---|---|---|---|
|Synthetic Desktop 1214|33c28db8-9f0b-4d60-bc28-1dcf0ee8e6d5|1|i0_2|
|Synthetic Pixel 1214|58ce904b-2284-416b-acfc-f049fcca411f|1|i0_2|

Both snapshots store 6-8 pears with null unit, 1/2 cup yogurt, 3/2 tbsp honey, 3/4 tsp cinnamon and null salt quantity. Desktop used Unicode and Pixel used ASCII for the range and yogurt fraction. Step 1 supersedes the initial empty-store and device-test status above. Chat read calls and approval counts are not recorded in the mutation log. Continue with Step 2 on each existing recipe.

## Device acceptance / 2026-12-14 / Step 2 PASS

Owner reported both edits appeared successful. Read-only D1 comparison of sequences 1 to 3 (Desktop) and 2 to 4 (Pixel) confirmed one update_recipe per record at revision 2. Both successful receipts matched recipe and request IDs and listed only i0_2. Honey changed from 3/2 to 2/1 tbsp with line "2 tbsp honey". All other recipe content and IDs were unchanged. The revision and update timestamp advanced. Desktop supplied a numeric quantity hint and an explicit Uncategorized aisle hint, leaving the normalized aisle unchanged. Pixel supplied a string quantity hint. Next check is append_note on each recipe.

## Device acceptance / 2026-12-14 / Step 3 PASS

Hosted D1 sequences 5 (Desktop) and 6 (Pixel) each recorded one append_note at revision 3. The sole note reads "Try chilled." and carries the correct recipe ID, date and revision. Both successful receipts matched request, recipe and note IDs. Removing notes, revision and updatedAt from the comparison left identical content to revision 2, including 2 tbsp honey. Next check is replay, duplicate prevention and stale revision rejection.

## Device acceptance / 2026-12-14 / Step 4 PASS

Owner reported all six checks passed across desktop and Android (exact note replay, duplicate create and stale edit on each). Paginated D1 inspection found exactly the original six committed revisions across two recipes. Each remains at revision 3 with 2 tbsp honey, one "Try chilled." note and no tags. No duplicate recipe, note or stale edit persisted. The ledger confirms the resulting state. Replay responses and rejected calls do not create rows, so their individual outcomes are owner-reported.

## Device acceptance / 2026-12-14 / Steps 5 and 6 PASS

Owner confirmed fresh-chat retrieval after reopening ChatGPT and automatic production plugin selection without @ on desktop and Android. All six device steps passed on both platforms. These read-only interactions are owner-reported. The mutation ledger cannot identify plugin selection or approval prompts.

Follow-up hosted inspection found six revisions total. Both recipes remain at revision 3 with 2 tbsp honey, one "Try chilled." note and no tags. The Site still lists one allowed user and zero external visitors. Hosted public access, independent non-owner authorization and hosted recovery remain open.

## Hosted synthetic recovery / 2026-12-14 / PASS to local SQLite

Two complete paginated Sites DB reads agreed. Saved the format 1 backup outside Git at ~/NateRecipesBackups/phase1-20261214-160735/synthetic.json. SHA-256 24C0936F7BE26ACE8A1A2C9940EB151A53C1D7DDE4E58965FE6B0D8F9C2487E5. Node 22 restored all six revision rows and zero archives into an empty in-memory database. All rows matched, integrity and foreign key checks passed, all receipts matched, both detail projections returned revision 3 with one note and 2 tbsp honey. No hosted writes. This small static fixture check does not establish transactional backup for an active collection or a hosted restore.

## Owner authorization v2 / 2026-12-14

Owner waived a separate public Site and live second-account exercise. Neither was performed. Production remains private. All six owner-confirmed desktop and Android writes carried the same Site-scoped actor digest. Configured that digest as a hosted secret alongside the verified owner email. The shared service checks both before any tool call. Missing or mismatched configuration denies access. No first-caller enrollment or web mutation route exists.

Sites deployment appgdep_6b20637dd9f08191a69e950696333e50 succeeded with MCP and environment revision 2. Saved version appgprj_6b20514715fc8191831979654d9049ad~appgver_6828765c19bc81918c08769e0cbff2f3 returned source f5a2b9b043b6d39e9c84c78b7a04b048d58edaa9. GitHub site/ tree 2e0fd3e5bbe7fd23fdb98a15ff6feefed900ec54 matches that source. Plugin ID unchanged.

PASS service regression, TypeScript, build and local Worker. Matching synthetic owner succeeded. A different ID with the correct email and the correct ID with a different email were denied. Live checks.py returned 401 for anonymous and fake identity and 403 for foreign Origin on all writers. Hosted revision count stayed six. These perimeter checks cannot verify public dispatch behavior. Native owner calls were tested on v1. The current authoring session lacks the production plugin tools for a v2 owner call.

## Phase 2 · private version 3 · 2026-12-14

* Sites deployment appgdep_6b2066801d6c81919db19c0d206b318b succeeded at 21:58:31 UTC with MCP, secret revision 2 and the same personal plugin. Saved version appgprj_6b20514715fc8191831979654d9049ad~appgver_ea33104ebf0481919c9c45c5449b3d0a returned commit 0f01f79f31199758c43909894117abb438f17253. The 142-file GitHub site/ tree matches Sites tree 2070f522a4bf410389251cdebdf01e19bcf3e999. Local package SHA-256 7fb8b04ebdb23a496b0c25896454256506b2cf755c6edb89051de118f66385fb. The Sites version is the deployment authority.
* PASS hosted migration 0001_dry_micromax. Database overview returned archives, pantry, products and revisions. Post-release paginated reads of revisions and archives exactly matched the original hosted Phase 1 synthetic export. Pantry starts virtually empty at revision 1. Product index writes and recipe snapshots share a D1 transaction. Existing unindexed rows use a bounded fallback. No seed, fixture reset or real-data import ran on the Site.
* PASS private perimeter. checks.py issued 23 requests. Root, export, backup validation, pantry, old commit, import, delete and restore paths returned 401. Direct anonymous and forged identity calls to create, update, note, delete and restore each returned 401. Five cross-origin calls returned 403. The actual public perimeter and a second signed-in account were waived. The bundled Worker rejects mismatched identity, missing configuration and foreign-Origin pantry changes.
* PASS private browser at 393 × 852. The existing Sites service credential supplied read access without owner identity. Chromium searched pears, retrieved both cards, notes and histories, selected both in groceries, checked 16 and 1 cup in Keep output, reloaded and compared the text. Service-only /export returned 403. Python direct HTTP with query strings got 403 text/plain code 1010 without the application headers. Chromium got HTTP 200 for the same ingredient query. Independent ChatGPT web retrieval on a public hostname remains unverified.
* PASS local Playwright at 1366 × 880 and 393 × 852 using the compiled Worker, isolated D1 and local-only legacy seed cards. Same five fixtures in both engines verified 2 cans chickpeas, 4 garlic cloves, 1/3 cup cream, 1/3 cup diced white cheddar, distinct mustards and 1/6 cup cream at half scale. Legacy returned 43 rows and the new required list 46. Two previously combined unknown spice amounts get separate rows and lemon juice remains distinct from whole fruit. Estimates are advisory only. Default screen and Keep quantities use the upper range. The browser suite checked keyboard submission, no matches, tag filtering, ordered collection, persisted selection, pantry toggle, manual exclusion, copy or selectable fallback and no horizontal overflow. Local PDFs in artifacts/ stay outside Git.
* PASS PyMuPDF checks on 10 Chromium files. Five single-page Letter cards, one 3-page stress card through step 55, a 2-page notes-on card and 3 single-page list variants. Checked printable bounds, visible notes, hidden controls, unchecked squares, manual heavy cream exclusion and pantry chickpea exclusion.
* PASS site/restore.mjs on two bundles outside Git in ~/NateRecipesBackups/phase2-20261214-165630/. Local lifecycle sample 3 recipes, 9 revisions and 1 pantry row, manifest digest 9e8f98cfe514978fbfdc2a19247ca5fcf619f8314ed7157abb6212ae6fb4cbde. Repackaged private Phase 1 export 2 recipes, 6 revisions, digest c8ec5d8f6a58d510d06f2b83221b590d09e182e93776bcb74a8755bb1f05ce92. Corruption and existing destination were rejected. Both reconciliations passed. Neither fixture set contained original photo files. Owner download and validation tested in the built Worker only.
* NOT RUN on physical devices for Phase 2. See OWNER_RUNBOOK.md. The authoring chat still exposes only the Sandbox recipe tools. No production plugin write was simulated or inferred during this release.

### Repeat the regression suite

Use Node 22.23.3. Inside site run npm ci --include=optional, node scripts/book.mjs, node test.mjs, node phase2.mjs, npx tsc --noEmit and npm run build using the Sites portable profile. At repository root run node worker-test.mjs, node browser-parity.mjs and python verify-print.py. Browser comparison requires the read-only sibling NateRecipesGPT with its installed Playwright Chromium and seed file. PDF checks use PyMuPDF. The comparison harness dispatches only to Miniflare. Run checks.py with the private Site origin for perimeter checks. live-browser.mjs and private-read-check.py are authoring checks using the existing Site-specific service credential in memory only. Do not paste credentials into a prompt, file or command line.

### Deployment limits

Search API pages contain 20 items up to 2,000 current candidates, eight terms and 20,000 product matches. Legacy fallback covers 100 unindexed current records. The web budget is 240 requests per minute per address per Worker isolate, not a distributed quota. MCP duplicate detection and search still scan current snapshots. Responses use no-store to avoid stale or identity-dependent shared data. Pantry uses revision-checked updates. Version 2 backup validation accepts up to 16 MB via the browser. It is an integrity check, not an authenticity guarantee. Profile storage, record counts, asset sizes, API compatibility and actual usage before a real migration. The original Worker deployment SHA and remaining account allowance are still unverified.

## Owner acceptance ? Pixel website and grocery flow ? 2026-12-14

Owner confirmed all Pixel steps in the Phase 2 runbook worked, including mobile recipe scaling, grocery selection and Google Keep flow. This is owner-observed device evidence. The specific Keep checklist row count was not reported. Desktop printing, hosted owner backup download and discovery of the four new native tools in an ordinary chat remain open.

## Phase 3 migration complete / 2026-12-15

### Source snapshots and bundle

* Legacy production Git HEAD: `a5d5d36bffc5a521d22f21422e319a211f03520e`; dirty working tree documented in LEGACY_DRIFT.txt. Sandbox Git HEAD: `5ca9957493277bfff7b8ea6066f36569cd427357`, clean. Neither reference repository was written.
* Read-only legacy SQL export is outside Git at `C:\Users\hodge\NateRecipesBackups\phase3-20261214\legacy.sql`. Size 477,021 bytes, SHA-256 `66bfe69d70c6fbe50d2f95cb09bd33c4d810e7e0814ae6a885c79492ad1b4e54`; SQLite integrity `ok`, foreign-key violations 0.
* Final portable bundle is outside Git at `C:\Users\hodge\NateRecipesBackups\phase3-20261214\migration-bundle-v2.json`, manifest SHA-256 `b0390414c6b90cf0639c87cd037c43b261978f5b9e5c58fc5f6acd625329bf28`. It contains 22 recipes, 27 revisions, 31 archives and 1 pantry row. Source aliases, receipts and commands are archived as inert rows; old commands were not replayed.

### Live D1 reconciliation

Independent paginated Sites D1 reads found 27 revisions across 22 distinct recipe IDs, 31 archives, one pantry row with 38 items and 457 product index rows. All revision operations are `import`; the synthetic ID is absent. Archive IDs include `legacy-table:aliases`, `legacy-table:receipts`, `legacy-table:commands` and `pantry:1`. The source table archives represent 6 aliases, 28 receipts and 25 commands. The pantry archive records source revision 6, and the live items match it. The legacy source had zero notes and zero photo references/files.

### Final deployed release and access boundary

* Site URL: `https://nates-recipes.naterworks.chatgpt.site`; project `appgprj_6b20514715fc8191831979654d9049ad`; plugin ID `plugin_asdk_app_sites_0505e903fa6081918b706b0fa80778c2`.
* Final Site source commit `08ee28243a0ea2819535255aa9292fba20227336`; saved version `appgprj_6b20514715fc8191831979654d9049ad~appgver_0e74c189eb3081919600088327fbebe3`; deployment `appgdep_6b20b59fa0b88191bd4113ba3a7beeba` succeeded with MCP enabled and environment revision 9. Sites version metadata confirms that source commit.
* Site audience is public. The access policy has exactly one owner (`hodge.nate@gmail.com`), no groups and no external visitors. Unauthenticated `GET /api/search` returned HTTP 200 with 20 first-page results. Anonymous `POST /api/pantry` returned HTTP 403. Server-side mutations still require the verified Site user ID, matching owner email and owner digest.
* `MIGRATION_TOKEN_HASH` is absent from the final environment. The temporary `/api/backup/restore` endpoint and authorization logic were removed. Public reads and anonymous write denial were rechecked after final deployment.

### Regression and owner check

PASS: Phase 1 `test.mjs`, Phase 2 `phase2.mjs`, TypeScript no-emit, Vinext build and Phase 3 checksum/schema rehearsal. The final rehearsal verified 22 recipes, 27 revisions, 31 archives, 457 products and pantry archive equality.

OWNER CHECK: In ordinary fresh ChatGPT conversations, select the production **Nate's Recipes** plugin and verify read-only discovery/retrieval on desktop and Android. This authoring session exposes Sandbox tools and cannot provide that account-level plugin observation. Do not repeat synthetic writes against imported recipes. Phase 4 cutover and retirement remain unapproved.

At the source verification commit, the GitHub root was `03862140b85542662d61b6a2f459173e42359f7a`. The `site/` subtree is `2b12937334cc8176b79917bfdfe12f51e3668626`, identical to the deployed Site repository tree at source commit `08ee28243a0ea2819535255aa9292fba20227336`. The remote branch `main` was verified at that commit; later root commits changed documentation only and left the `site/` subtree unchanged.

## Recipe slug correction / 2026-12-15

The migration bundle confirms the Honey-Berbere Carrots snapshot carries `id` and `slug` both as `honey-berbere-carrots`, matching the title's normalized slug. The migration preserves the legacy recipe ID and URL slug. The duplicate was produced later by shared Site slug generation, which appended the same ID to the normalized title. New recipe creation assigns UUID IDs, so it produces one title slug plus a distinct ID and did not cause this duplicate. Fixed the shared slug helper: when a legacy ID already equals the normalized title slug, it uses that string once; UUID-backed records retain the title-plus-ID disambiguator. Existing long canonical paths redirect to the short URL.

PASS: `test.mjs` checks the migrated ID/title shape and UUID-backed creation. `phase2.mjs` checks the short canonical URL and 308 redirect from the old duplicated path. `test.mjs`, `phase2.mjs`, `scripts/book.mjs`, TypeScript `--noEmit`, and the Vinext production build all passed. Live checks: `/recipes/honey-berbere-carrots` returned HTTP 200; the old duplicated URL returned HTTP 308 to the short route; `/api/recipes/honey-berbere-carrots` returned the short canonical URL.

Current Site source commit `6cc4f33aa5a07167106f2f5fc1a7fd1471ca0e35`; saved version `appgprj_6b20514715fc8191831979654d9049ad~appgver_b82b23c60cc88191b3ebeded23cc63c3`; successful deployment `appgdep_6b218d4957e88191bb62fd93dc6789b0`; Site source tree `d92f4bdd5917511f72074ba102084fd87dbbfa91`. The root GitHub `site/` tree equality is verified in this source update.


## Print layout update / 2026-12-17

Print ingredient lists now use one column for up to 8 items, two columns for 9-18 items, and three columns for 19 or more items per ingredient group. List items stay together when they wrap. The existing screen layout is unchanged.

For Beef Barley Soup With Lemon, Chromium computed three print columns for its 24-item ingredient group. A generated Letter PDF contains one page and retains the full recipe text.

Current Site source commit `ae13a9dd306609f88e41fc24cbbc18eb177e094b`; saved version `appgprj_6b20514715fc8191831979654d9049ad~appgver_e8235086f10c8191b25bc9dfc2def3be`; successful deployment `appgdep_6b24451988f881919104d6fe428d8b40`; Site source tree `816ccc6147a84a808ef3e117d6cb21ff5f5c124f`. The production root repository is synced to this Site tree.


## Screen ingredient columns / 2026-12-17

On screens 701px and wider, a group with 13 or more ingredients spans the recipe width and its list flows into two balanced columns. Shorter lists remain one column. Narrow screens keep all ingredient lists in one column.

Live Chromium check on Beef Barley Soup With Lemon: desktop (1280px) computed two columns in an 850px group; mobile (390px) computed one column. Screenshots were inspected at both sizes.

Current Site source commit `e7c93b642ad3dacfe6cf387ca9c2d973a77c28fd`; saved version `appgprj_6b20514715fc8191831979654d9049ad~appgver_525b7e1de7888191aeb39750ef4fc8a9`; successful deployment `appgdep_6b2447e609948191902f64ceb3df7250`; Site source tree `56d8c4fb49e4a5b68de2eb443df12fa09ef2318c`.


## Grocery List collection button removal / 2026-12-17

The Grocery List client now skips rendering the Add button for collection ID `thanksgiving-2026`. The collection data and its recipe membership remain intact.

PASS: production deployment succeeded with MCP enabled. A live Chromium visit to `/groceries` found no button named ?Add Thanksgiving 2026?; the Thanksgiving collection endpoint still lists its five members.

Current Site source commit `c2174c2cbc2f199802a74da295d2d9a63cee930b`; saved version `appgprj_6b20514715fc8191831979654d9049ad~appgver_ac36bf7a2bf081919e8f833065a5a49e`; successful deployment `appgdep_6b2473becc788191b3d5e1843f11929d`; Site source tree `2a2590338a6b29210ccbd254065ceab2a0d0e280`.
