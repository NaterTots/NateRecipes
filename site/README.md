# Nate’s Recipes

Private Phase 1 Site. Run with Node 22.23 or newer on the 22.x line. Install using npm ci, run node test.mjs and npx tsc --noEmit, then npm run build. The Sites workflow provisions DB and applies drizzle migrations. Set RECIPE_OWNER as a Sites secret from the owner access policy before publishing. Without it MCP calls fail closed. Use only synthetic data. See the release repository for the runbook.
