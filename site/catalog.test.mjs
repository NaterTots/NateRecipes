import assert from "node:assert/strict";
import { clean, adapter, dump } from "./storage.mjs";
import { serve } from "./book/web.ts";
import { call, digest } from "./app/mcp/service.ts";
import { groceries } from "./book/grocery.ts";
import { exportBook, validateBundle } from "./book/portable.ts";
import { checked } from "./book/grocery-store.ts";
import { converter, mul } from "./book/measure.ts";
import { resolver, initial, pantryKey } from "./book/shopping.ts";
const sql = clean(),
  db = adapter(sql);
const origin = "https://example.invalid";
const owner = { email: "owner@example.invalid", actor: await digest("test") };
const headers = {
  "oai-authenticated-user-id": "test",
  "oai-authenticated-user-email": owner.email,
};
const run = (name, args) =>
  call(db, name, args, new Headers(headers), owner, origin);
const get = (path, signed = true) =>
  serve(
    new Request(origin + path, { headers: signed ? headers : {} }),
    db,
    owner,
  );
const post = (data, signed = true) =>
  serve(
    new Request(origin + "/api/grocery-config", {
      method: "POST",
      headers: {
        ...(signed ? headers : {}),
        origin,
        "content-type": "application/json",
        "x-recipe-action": "grocery",
      },
      body: JSON.stringify(data),
    }),
    db,
    owner,
  );
sql
  .prepare("INSERT INTO pantry VALUES(?,?,?)")
  .run(2, '["sugar","lemon juice"]', new Date().toISOString());
const recipe = (title) => ({
  title,
  ingredientGroups: [
    {
      heading: "Main",
      ingredients: [
        { line: "1 cup flour", canonicalName: "flour" },
        { line: "1 tbsp butter", canonicalName: "butter" },
        { line: "2 tbsp test flakes", canonicalName: "test flakes" },
      ],
    },
  ],
  instructionGroups: [{ heading: "Prep", steps: ["Mix."] }],
});
const ids = [];
for (const title of ["Batter", "Dough"]) {
  const r = await run("create_recipe", {
    requestId: crypto.randomUUID(),
    recipe: recipe(title),
    intentionalVariant: true,
  });
  assert.equal(r.status, "ok", JSON.stringify(r));
  ids.push(r.recipeId);
}
const pub = await (await get("/api/grocery-config", false)).json();
assert.equal(pub.owner, false);
assert.equal(pub.revision, 2);
assert.deepEqual(pub.catalog.pantry, [
  pantryKey("granulated sugar"),
  pantryKey("lemon", "juice"),
]);
assert.equal((await get("/api/grocery-history", false)).status, 403);
assert.equal((await get("/api/grocery-inventory", false)).status, 403);
assert.equal(
  (await post({ baseRevision: 2, catalog: initial }, false)).status,
  403,
);
const inventory = await (await get("/api/grocery-inventory")).json();
const batches = inventory.map((r) => ({ ...r, multiplier: "1" }));
const c = pub.catalog;
const p = c.products.find((p) => p.id === "granulated sugar");
p.name = "White baking sugar";
p.aliases.push("granulated sugar");
const change = { baseRevision: 2, catalog: c, action: "Renamed sugar" };
assert.equal((await post(change)).status, 200);
assert.equal((await post(change)).status, 409);
assert.ok((await (await get("/api/pantry")).json()).items.includes(p.name));
assert.equal((await post({ baseRevision: 3, restore: 2 })).status, 200);
assert.deepEqual((await (await get("/api/pantry")).json()).items, [
  "granulated sugar",
  "lemon juice",
]);
const lookup = await run("search_grocery_products", {
  query: "warm lemon juice",
});
assert.equal(lookup.match.part, "juice");
assert.equal(
  (await run("get_grocery_product", { productId: "lemon" })).product.parts
    .length,
  2,
);
const unknown = await run("list_unrecognized_ingredients", {});
assert.equal(unknown.total, 2, JSON.stringify(unknown));
const mapping = {
  requestId: crypto.randomUUID(),
  expectedCatalogRevision: 4,
  recipeId: ids[0],
  ingredientId: "i0_2",
  expectedRevision: 1,
  scope: "ingredient",
  productId: "chili flakes",
};
const saved = await run("update_grocery_mapping", mapping);
assert.equal(saved.status, "ok", JSON.stringify(saved));
assert.deepEqual(await run("update_grocery_mapping", mapping), saved);
const updated = (await (await get("/api/grocery-config")).json()).catalog;
const result = groceries(batches, [], "shopping", undefined, updated);
assert.equal(
  result.find((r) => r.product.id === "chili flakes").origins.length,
  1,
);
assert.equal(
  result.find((r) => r.product.id === "test flakes").origins.length,
  1,
);
assert.equal((await run("list_unrecognized_ingredients", {})).total, 1);
const backup = await exportBook(db);
await validateBundle(backup);
const restored = clean(":memory:", { ...backup.data, format: 1 });
assert.deepEqual(dump(restored), dump(sql));
const conversion = {
  qty: "1",
  from: "cup",
  toQty: "125",
  to: "g",
  approx: true,
};
const route = converter([conversion])("tbsp", "kg");
assert.deepEqual(mul([16n, 1n], route.factor), [1n, 8n]);
assert.throws(() => converter([conversion, { ...conversion, toQty: "120" }]));
assert.throws(() =>
  checked({ ...initial, products: [...initial.products, initial.products[0]] }),
);
assert.equal(resolver(initial)("large egg white").part, "white");
assert.equal(resolver(initial)("freshly chopped onions").p.id, "onions");
console.log(
  "PASS migration, owner access, stale edits, rename, undo, mappings, MCP replay, conversions, backup and restore",
);
