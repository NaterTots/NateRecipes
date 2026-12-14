# Owner runbook · Phase 1 only

Keep the Site private. Use only made-up recipes and the same Plus account.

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

## Release hold

The owner waived the temporary public test and second-account exercise on 2026-12-14. No action is needed from another person. Keep this release private until the owner authorizes a change to public reading. Sharing must never grant editing permissions. The Site identity and both owner secrets must remain in place. If the owner loses access, verify the account and current Site identity before rotating either secret. Never disable the check or register a new owner automatically.

For local recovery use Node 22.23.3 in site. Run node test.mjs. For a trusted local database run node storage.mjs export DB_PATH NEW_BACKUP_PATH then node storage.mjs restore NEW_DB_PATH BACKUP_PATH with absolute paths outside Git. Restore refuses existing destinations. Site source export excludes database contents. No remote restoration or migration is authorized.

## Repeat the Phase 1 fixture restore check

From the repository root with site dependencies installed and Node 22.23.3, run node verify-recovery.mjs "$HOME/NateRecipesBackups/phase1-20261214-160735/synthetic.json" in PowerShell. Expect PASS for both recipe pages. This reads the saved synthetic backup and restores only into memory. Keep backup contents outside Git and chat.
