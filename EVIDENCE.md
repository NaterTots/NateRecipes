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
