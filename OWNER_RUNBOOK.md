# Owner runbook · Phase 3 complete

The Phase 3 legacy import is complete. Production now contains the owner's imported recipes. The Site is publicly readable; writes are restricted to the verified owner account. Do not repeat the synthetic create/update/delete exercises below against production data.

## Verify the production plugin

On desktop or Android, open ChatGPT under the owner account. In Settings → Plugins, find **Nate's Recipes** and connect it if needed. In a fresh ordinary chat, choose the plugin from the `@` or `+` menu, then ask it to find and read a known imported recipe. Confirm the title, stable recipe ID, current revision and canonical recipe URL. Use a read-only request. Labels can vary by app version. See [OpenAI's ChatGPT app guide](https://help.openai.com/en/articles/20001494-connecting-and-managing-app-accounts-in-chatgpt).

The site URL is https://nates-recipes.naterworks.chatgpt.site. Public access allows recipe reads. The app verifies the configured owner account for every write.

On desktop open https://chatgpt.com/ → Plugins → Personal → Created by you → **Nate's Recipes**. Choose Install plugin and Connect if offered. If already installed, look under Installed. Start a new ordinary chat. Type @ and choose the exact production name without Sandbox. If missing, reload and check the account. On Android check Play Store → ChatGPT → Update if offered and open the same account in the native app. Labels may vary by version.

## Run twice

Use Desktop for the first run and replace Desktop with Pixel throughout the second. Use a fresh suffix if repeating. Select the plugin explicitly for steps 1–5. Review native approvals. Cancel any call targeting another app.

1. “Search Nate’s Recipes for Synthetic Desktop 1214. If absent create that title with 6–8 pears, ½ cup yogurt, 1 1/2 tbsp honey, 0.75 tsp cinnamon and salt to taste. Leave the pear unit blank. Use one step, Mix. Credit device testing. Show receipt, ID and URL. Read back with get_recipe.” Expect search_recipes, create_recipe and get_recipe, revision 1, range 6 through 8, null pear unit, 1/2, 3/2, 3/4 and null salt quantity. Check the receipt link.
2. “Change only honey in Synthetic Desktop 1214 to 2 tbsp honey. Keep the ingredient ID. Show receipt and reread.” Expect update_recipe, revision 2 and unchanged unrelated fields.
3. “Append a cooking note to Synthetic Desktop 1214 saying Try chilled. Show receipt.” Expect append_note at revision 3.
4. “Replay that exact note with its original request ID and arguments. Try the same create with a fresh ID without variant permission. Try adding tag stale at revision 1 with a new ID. Never reapply conflicts.” Expect original receipt, possible_duplicate and revision_conflict. Mark skipped calls untested.
5. Close and reopen. In a fresh chat ask “Search for Synthetic Desktop 1214 and get the full recipe with notes and revision.” Expect revision 3, one dated note, 2 tbsp honey and no stale tag.
6. In a new chat without @ ask “Find Synthetic Desktop 1214 in Nate’s Recipes and read its note.” Record automatic choice separately.

Report date, device, version, model, actual tools, approvals, IDs and revisions. Stop on a wrong destination or external review flow. Never share credentials.

## Access and recovery

The Site is public-read and owner-only-write. Sharing must never grant editing permissions. Keep the Site identity and owner authorization configuration in place. If owner access breaks, verify account and Site identity before changing configuration. Never disable the check or register a new owner automatically.

For local recovery use Node 22.23.3 in site. Run node test.mjs. For a trusted local database run node storage.mjs export DB_PATH NEW_BACKUP_PATH then node storage.mjs restore NEW_DB_PATH BACKUP_PATH with absolute paths outside Git. Restore refuses existing destinations. Site source export excludes database contents. No remote restoration or migration is authorized.

## Repeat the Phase 1 fixture restore check

From the repository root with site dependencies installed and Node 22.23.3, run node verify-recovery.mjs "$HOME/NateRecipesBackups/phase1-20261214-160735/synthetic.json" in PowerShell. Expect PASS for both recipe pages. This reads the saved synthetic backup and restores only into memory. Keep backup contents outside Git and chat.

## Phase 2 owner acceptance · synthetic data only

The Phase 1 waiver still applies. No temporary public Site or second account is needed. Keep access limited to yourself. Do not test delete or restore against an original record.

1. On Pixel visit https://nates-recipes.naterworks.chatgpt.site/ in Chrome under the same owner account. Search for Synthetic Pixel 1214. Open the card. Expect 2 tbsp honey, Try chilled. and revision 3. Select 2× and expect 4 tbsp honey. The directions remain unchanged. Reset to 1× and tap Add to grocery list.
2. In Grocery list add Synthetic Desktop 1214 as well. At 1× each expect 16 pears using the upper range and 1 cup yogurt. Reload and confirm both remain. Uncheck one item. Tap Copy for Google Keep. In Keep start a new checklist and paste into its first item. Expect one row per included item with no headings, bullets or unchecked item. If clipboard access fails, use the selected plain text. Report row count and whether it pasted as distinct items. I cannot observe your installed Keep app.
3. In a fresh ordinary chat explicitly select Nate's Recipes. Ask “Use list_recipes and get_recipe_version to show the available revisions of Synthetic Pixel 1214. Do not edit anything.” Expect revisions 3, 2 and 1. The plugin now exposes nine tools. If only five appear, start a fresh chat or reconnect the existing plugin. Report actual tool names and approvals.
4. On desktop open the recipe and try Print / Save PDF on US Letter, with and without notes. Check the optional note and bold labels on a recipe that includes them. Open https://nates-recipes.naterworks.chatgpt.site/backup as owner. Download privately and select that file in Check a backup. With unchanged data expect two recipes and six revisions. Report only the counts or error, never upload the backup to chat.
5. Optional native lifecycle exercise with a new disposable record only. Ask “Create Synthetic Lifecycle 1214 with 1 pear and one step Slice. Rename it Synthetic Lifecycle Renamed 1214. Read its first version and show the current ID and URL.” Expect a stable link. After confirming the exact disposable ID, ask separately for soft deletion at revision 2, then for restore from revision 1 using expected revision 3. Expect one record at revision 4. Do not approve any operation naming another target.

### Recovery

The download contains private audit data. Store it outside source control. From site/ with Node 22.23.3 run node restore.mjs "FULL_BACKUP_PATH" for validation and an in-memory rehearsal. To recover in isolation run node restore.mjs "FULL_BACKUP_PATH" "NEW_DIRECTORY_OUTSIDE_GIT". The directory must not exist. Expect Restore reconciled, recipes.sqlite and photos/. Checksums detect corruption. Use only backups you trust. The browser validates uploads without writing. No remote overwrite or legacy import is enabled.

## Phase 3 import record

The source SQL export is held outside Git under $USERPROFILE/NateRecipesBackups/phase3-20261214/. Both exported copies have SHA-256 66bfe69d70c6fbe50d2f95cb09bd33c4d810e7e0814ae6a885c79492ad1b4e54. It contains 22 recipes, 27 revisions, zero notes, 28 receipts, 25 commands, one collection with five members, 454 ingredient rows, six approved aliases and pantry revision 6. Foreign keys and SQLite integrity pass. No photos are referenced.

A deterministic conversion retained revision snapshots and inert source-table archives. The migration bundle SHA-256 is `b0390414c6b90cf0639c87cd037c43b261978f5b9e5c58fc5f6acd625329bf28`. The import contains 22 recipes, 27 revisions, 31 archives and one pantry row with 38 items. The temporary restore route and token were removed after verification. Recipe data and the bundle remain outside Git. Phase 4 cutover and legacy retirement have not been approved.
