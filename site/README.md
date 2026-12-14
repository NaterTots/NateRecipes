# Nate’s Recipes · Phase 2

Private synthetic release for ChatGPT Sites. The web catalog and meal planner reuse the legacy styles, renderers and calculations. Native MCP is the only recipe writer. Both the verified owner email and digest of the Site-scoped owner ID must match the existing Sites secrets RECIPE_OWNER and RECIPE_OWNER_DIGEST. Missing values deny access. Use Sites dispatch only.

Use Node 22.23.3, npm ci --include=optional and the portable Sites profile. Run node scripts/book.mjs to rebuild the browser module and photo inventory, node test.mjs, node phase2.mjs, npx tsc --noEmit and npm run build. Migrations are additive. Use npm run db:generate for subsequent schema changes. The shared Sites workflow packages and publishes the version. Do not copy private state or credentials.

Place approved original JPEG or WebP files in public/photos before building. Photo paths must exist in the inventory. The app bundles static assets into owner backups as base64. Keep the full inventory small enough for the Worker. No production assets or data have been migrated.

The owner can download a version 2 bundle from /backup. Keep it outside Git. Run node restore.mjs BACKUP_PATH to validate and reconcile in memory. Add a new destination directory argument for an isolated SQLite restore with assets. Never overwrite a live store. See the release repository for the parity matrix, limits and device checks.
