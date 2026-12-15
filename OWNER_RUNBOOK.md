# Owner runbook - Phase 3 complete

Production is live at https://nates-recipes.naterworks.chatgpt.site. The Site allows public reads and restricts writes to the verified owner account. The legacy Worker remains available and unchanged. Phase 4 cutover and retirement are not approved.

## Connect and verify the plugin

In ChatGPT, open Settings and find **Nate's Recipes** under Plugins (or Apps, depending on the client version). Install or connect it if prompted. In a fresh ordinary conversation, choose Nate's Recipes from the `@` or `+` menu. OpenAI's [ChatGPT app guide](https://help.openai.com/en/articles/20001494-connecting-and-managing-app-accounts-in-chatgpt) describes app connections.

On desktop and Android, ask a read-only question such as: "Find [a known imported recipe title] in Nate's Recipes and show its full recipe, stable ID, current revision, and canonical URL." Confirm the returned title and ID against the recipe page at the Site URL above. Do not create or edit a recipe for this acceptance check. If the plugin is missing, reconnect it and retry in a fresh conversation.

## Phase 3 import record

The import contains 22 recipes, 27 revisions, 31 archives and one pantry row with 38 items. The bundle SHA-256 is `b0390414c6b90cf0639c87cd037c43b261978f5b9e5c58fc5f6acd625329bf28`. Source SQL and bundle files are kept outside Git in `NateRecipesBackups/phase3-20261214/`. The temporary restore route and its token were removed after import verification.

The final deployed Site source commit is `08ee28243a0ea2819535255aa9292fba20227336`; its successful deployment has MCP enabled. The GitHub root repository contains the matching `site/` tree. See STATUS.md, MIGRATION_REPORT.md, PARITY_MATRIX.md and EVIDENCE.md for reconciliation and test details.

## Recovery and scope

Keep private backups outside source control and chat. Use the local restore tool only with a trusted backup and a new isolated destination, following the recovery instructions in the repository. Do not import the legacy export again, clear production data, change the legacy Worker, perform cutover or decommission anything without a new approval.
