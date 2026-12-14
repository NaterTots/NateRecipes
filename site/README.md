# Nate’s Recipes

Private Phase 1 Site. Run with Node 22.23 or newer on the 22.x line. Install using npm ci, run node test.mjs and npx tsc --noEmit, then npm run build. The Sites workflow provisions DB and applies drizzle migrations. Set RECIPE_OWNER from the verified owner email and RECIPE_OWNER_DIGEST from the service digest of the confirmed Site-scoped owner ID as Sites secrets. Missing or mismatched values deny MCP calls. Never auto-enroll a caller. Use only synthetic data. See the release repository for the runbook.
