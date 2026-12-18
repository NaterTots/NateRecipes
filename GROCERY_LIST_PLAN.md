# Grocery List roadmap

**Updated December 17, 2026. Phases 1 through 3 are live.**

The goal is one useful shopping list across recipes, with the original ingredient lines preserved for cooking. These phases track Grocery List improvements independently of the site migration in [STATUS.md](STATUS.md).

## Phase 1 — Combine ingredients and improve pantry matching

**Complete and deployed** on December 17, 2026 to the [production Grocery List](https://recipes.naterworks.chatgpt.site/groceries). Sites version 19, source commit `09a572d5c30f501719a2894cecae3335854ce006` in `site/`. The build and test suites passed. The live page and JavaScript were checked after publication.

- [x] Normalize common preparation, temperature, purpose, size and plural variations before grouping. Use reusable rules so new phrases such as “warm fresh lemon juice” and “large egg white” work without a separate alias for every phrase.
- [x] Default butter to unsalted butter, sugar to granulated sugar, and flour to all-purpose flour. Preserve explicit products such as salted butter, powdered sugar, brown sugar, bread flour and peanut butter. Treat plain vanilla and “vanilla extract or paste” as extract. Keep explicitly required paste separate.
- [x] Use the same naming rules for pantry edits and grocery matching. Show which pantry entries caused exclusions. Whole eggs cover whites and yolks. Whole lemons cover juice and zest. Juice alone cannot cover zest.
- [x] Deliver two purchasing calculations early from Phase 2. Within each scaled recipe, across its ingredient groups, use whole eggs plus the greater of whites or yolks. Pair lemon juice and zest within that recipe, estimating 3 tbsp juice per lemon. Sum recipes independently. Never assume someone saved a leftover component for another recipe.
- [x] Keep recipe text intact and add regression coverage for the five cookie recipes, new phrases, pantry matching and overlap boundaries.

### Phase 1 exact requirements

Select one batch each of Nut Horns, White Chocolate Cranberry Cookies, Lemon Blueberry Thumbprint Cookies, Browned Butter Blueberry Cookies, and Spiced Holiday Chocolate Chip Cookies. Enable **Include items on My Pantry** and clear manual exclusions before comparing totals.

| Product | Expected result |
| --- | --- |
| All-purpose flour | 18 cups |
| Eggs | 12 for 11 whole eggs and 1 yolk |
| Unsalted butter | 3¾ cups |
| Salted butter | 2 cups |
| Granulated sugar | 5 19/48 cups, with brown sugars separate |
| Vanilla extract | 2½ tbsp |
| Water | 31/48 cup |
| Lemons | Zest of 2 and 3⅔ tbsp juice, estimated at 2 lemons |

Also check one white and one yolk together (1 egg) and in separate recipes (2 eggs). Repeat with juice and zest of one lemon. The count should be 1 together and 2 separately.

## Phase 2 — Make purchasing quantities easier to use

**Complete and deployed** on December 17, 2026. Sites version 23, source commit `f362a655ad98d116c9fa0e57d0a74fcca22f193e`. The live list uses `groceries(..., "shopping")`. Expand a row to inspect scaled recipe amounts and conversion assumptions. The checkbox independently controls inclusion.

- [x] Format mixed volumes in familiar measures. The five recipes above need ½ cup + 2 tbsp + 1 tsp of water.
- [x] Show 7½ US sticks of unsalted butter, 4 sticks of salted butter, 1 dozen eggs and about 2 lemons. No package size is assumed.
- [x] Estimate all-purpose flour at 125 g per cup and granulated sugar at 200 g per cup for totals of at least one cup. Round up to a tenth of a pound and mark with ~. Expect ~5 lb flour and ~2.4 lb sugar. Keep smaller amounts in kitchen measures.
- [x] Expand each row to see contributing recipes, scaled amounts, ranges and within-recipe overlaps.
- [x] Verify the five recipes on the live mobile layout, including scaling, exclusions, Keep text and generated PDF. Regression tests cover fractional batches, ranges, mixed units, pantry matching and overlaps.

## Phase 3 — Grocery admin and ingredient catalog

**Deployed December 17, 2026.** Sites version 24, source commit `28d927d95573b2630f29c1538748ea659c2a6393`. The migration retained all recipe revisions and 43 pantry entries. The live catalog started at revision 5 with 253 products including form-specific variants.

### Using Admin Config

Open [Grocery List](https://recipes.naterworks.chatgpt.site/groceries). If needed, use **Owner sign-in** under Shopping notes. **Admin Config** appears for the signed-in owner. Changes affect the shared shopping experience. Selected recipes, scales and checkbox exclusions stay local to each browser.

- **Current list** includes pantry items so you can add or remove them directly. Check two or more rows and choose **Combine selected**. Use an existing destination to keep its conversions, or type a new name. Choose all recipes or the selected lines only.
- **Edit** changes the shopping name, aliases, aisle, store, preferred unit and rounding. Enter a unit such as lb for automatic mass conversion. Add a product conversion for volume to weight, such as 1 cup to 125 g. Set whole-product yields under Components. For example, lemon juice uses 3 tbsp per fruit with an optional 45 ml metric yield.
- **Separate selected lines** moves checked recipe contributions to another product. This defaults to only those lines. A global separation matches the ingredient name and form in other recipes too.
- **All ingredients** includes products outside the meal plan. Use **Unconfigured only** to review new names. Unrecognized ingredients stay on the shopping list.
- **Rules** edits preparation vocabulary and lets you remove saved mappings or exceptions. Conditional words are retained unless a more specific product rule applies.
- **History** shows the latest 50 revisions. Undo restores the preceding snapshot. Restoring history creates a new revision of both the pantry and catalog. Recipe text stays unchanged.

### Implementation and checks

- [x] **3A** The additive D1 migration creates `groceryCatalog`. Each revision is one atomic snapshot of products, aliases, rules, conversions, component yields, overrides and pantry membership. The initial import reads [seed data](site/book/grocery-seed.json) and the existing pantry once. Editing the seed does not change a populated database. Earlier pantry rows are retained for backups.
- [x] **3B** [Resolution](site/book/shopping.ts) matches individual recipe and ingredient IDs, global name/form mappings, then product names and aliases with preparation cleanup. [Unit conversion](site/book/measure.ts) chains compatible units, rejects conflicting ratios and preserves incompatible quantities separately.
- [x] **3C–3E** [Owner controls](site/book/grocery-admin.ts) and [revision storage](site/book/grocery-store.ts) support editing, grouping, pantry actions, history, and stale-write rejection. Recipe ingredient IDs now reach the list.
- [x] **3F** Recipe writes report unmapped ingredients. MCP adds `search_grocery_products`, `get_grocery_product`, `list_unrecognized_ingredients` and `update_grocery_mapping`. Existing recipe lines remain intact. No AI call is needed to generate the list.

Compared 27 individual recipes, all recipes together, and the five-cookie set at half, single and double scale, with pantry on and off. All 174 label comparisons passed against the initial live configuration. Future intentional admin changes can change the baseline. Signed-in workflows and MCP mapping writes were exercised against local SQLite. Production checks covered anonymous access, catalog and pantry reads, mobile output, Keep and PDF. Owner writes were not exercised against live data.

## Resuming work

Start with [shopping rules](site/book/shopping.ts), [aggregation and estimates](site/book/grocery.ts), [pantry updates](site/book/pantry.ts) and [regression tests](site/grocery.test.mjs). The Grocery List UI lives in [client.ts](site/book/client.ts) and [render.ts](site/book/render.ts). Regenerate `site/public/app.js` from source.

Run these checks from the repository root with Node.js 22.13 or later in the 22.x series and site dependencies installed.

```powershell
Set-Location site
node --experimental-strip-types grocery.test.mjs
node --experimental-strip-types catalog.test.mjs
node --experimental-strip-types phase2.mjs
node --experimental-strip-types test.mjs
node scripts/book.mjs
```

The existing `phase2.mjs` suite covers broader site behavior. Its name does not indicate completion of Grocery List Phase 2.

After each release, update the date, check off delivered work, record the Sites version and source commit, and note any remaining verification or changes to the baseline.
