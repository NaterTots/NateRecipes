import assert from "node:assert/strict";
import { clean, adapter } from "./storage.mjs";
import { call, digest } from "./app/mcp/service.ts";
import { serve } from "./book/web.ts";
import { groceries, keepText } from "./book/grocery.ts";
import { scaleLine } from "./book/scale.ts";
import { exportBook, validateBundle } from "./book/portable.ts";
import { writeFileSync } from "node:fs";
const sql = clean(),
  db = adapter(sql),
  origin = "https://example.invalid";
const owner = { email: "owner@example.invalid", actor: await digest("test") };
const headers = {
  "oai-authenticated-user-id": "test",
  "oai-authenticated-user-email": owner.email,
};
const run = (name, args) =>
  call(db, name, args, new Headers(headers), owner, origin);
const get = (path, opts = {}) =>
  serve(new Request(origin + path, opts), db, owner);
const json = async (path) => {
  const r = await get(path);
  assert.equal(r.status, 200, path);
  return r.json();
};
const create = async (title, canonicalName, form) => {
  const recipe = {
    title,
    tags: ["dinner"],
    ingredientGroups: [
      {
        heading: "Main",
        ingredients: [{ canonicalName, form, line: "2 lb " + canonicalName }],
      },
    ],
    instructionGroups: [
      {
        heading: "Cook",
        steps: [{ lead: "Mix", text: "Use incidental nutmeg." }],
      },
    ],
  };
  const result = await run("create_recipe", {
    requestId: crypto.randomUUID(),
    recipe,
  });
  assert.equal(result.status, "ok");
  return result;
};
const a = await create("Raw roast", "beef roast", "raw"),
  b = await create("Leftovers", "roast beef", "cooked leftover");
await create("Seasoning", "roast beef seasoning", "");
const fallbackSlug = await create("Imported ID slug", "onion", "");
const migratedId = "imported-id-slug";
await db
  .prepare(
    "UPDATE revisions SET snapshot=json_set(snapshot,'$.id',?,'$.slug',?) WHERE recipeId=?",
  )
  .bind(migratedId, migratedId, fallbackSlug.recipeId)
  .run();
const migratedRecord = await json("/api/recipes/" + migratedId);
assert.equal(
  new URL(migratedRecord.url).pathname,
  "/recipes/" + migratedId,
  "a migrated ID that equals the normalized title uses one slug",
);
assert.equal((await get(new URL(migratedRecord.url).pathname)).status, 200);
const oldDuplicatePath = "/recipes/" + migratedId + "-" + migratedId;
const oldDuplicateResponse = await get(oldDuplicatePath);
assert.equal(oldDuplicateResponse.status, 308);
assert.equal(
  new URL(oldDuplicateResponse.headers.get("location")).pathname,
  new URL(migratedRecord.url).pathname,
  "the former duplicated path redirects to the shorter canonical URL",
);
/*
  Preserve the earlier fallback regression for imported records whose stable
  IDs do not equal the title slug.
*/
await db
  .prepare(
    "UPDATE revisions SET snapshot=json_set(snapshot,'$.id',?,'$.slug',?) WHERE recipeId=?",
  )
  .bind(fallbackSlug.recipeId, fallbackSlug.recipeId, fallbackSlug.recipeId)
  .run();
const fallbackRecord = await json("/api/recipes/" + fallbackSlug.recipeId);
assert.equal(
  (await get(new URL(fallbackRecord.url).pathname)).status,
  200,
  "generated canonical URL resolves when stored slug equals recipe ID",
);
assert.equal((await json("/api/search?ingredients=nutmeg")).results.length, 0);
assert.equal(
  (await json("/api/search?ingredients=chuck%20roast")).results[0].id,
  a.recipeId,
);
const found = await json("/api/search?ingredients=roast%20beef,eggs");
assert.deepEqual(
  found.results.map((v) => v.score),
  [3, 2, 1],
);
assert.deepEqual(found.results[0].missing, ["eggs"]);
assert.equal(
  (await json("/api/search?ingredients=leftover%20roast%20beef")).results[0].id,
  b.recipeId,
);
assert.equal((await get("/api/search?page=-1")).status, 400);
const recipeId = a.recipeId,
  act = (name, expectedRevision, rest = {}) =>
    run(name, {
      recipeId,
      expectedRevision,
      requestId: crypto.randomUUID(),
      ...rest,
    });
const renamed = await act("update_recipe", 1, {
  changes: [
    {
      op: "set_metadata",
      fields: {
        title: "New roast",
        collections: [{ id: "family", title: "Family", position: 1 }],
      },
    },
    {
      op: "append_instruction_group",
      group: { heading: "Serve", steps: ["Enjoy"] },
    },
    { op: "move_group", groupId: "sg0", position: 1 },
  ],
});
assert.equal(renamed.url, a.url);
assert.equal(
  (await json("/api/recipes/" + recipeId)).recipe.title,
  "New roast",
);
assert.equal((await json("/api/search?q=raw%20roast")).results[0].url, a.url);
const record = (await run("get_recipe", { recipeId })).recipe;
assert.equal(record.instructionGroups[1].id, "sg0");
assert.equal(
  (
    await act("update_recipe", 2, {
      changes: [{ op: "remove_step", stepId: "s0_0" }],
    })
  ).status,
  "validation_error",
);
assert.equal(
  (
    await act("update_recipe", 2, {
      changes: [
        { op: "remove_group", groupId: record.instructionGroups[0].id },
      ],
    })
  ).revision,
  3,
);
assert.equal((await act("append_note", 3, { text: "Note one" })).revision, 4);
assert.equal((await act("append_note", 4, { text: "Note two" })).revision, 5);
assert.deepEqual(
  (await json("/api/recipes/" + recipeId)).notes.map((n) => n.text),
  ["Note two", "Note one"],
);
assert.equal((await act("delete_recipe", 4)).status, "revision_conflict");
const deletion = { recipeId, expectedRevision: 5, requestId: "delete-1" };
const receipt = await run("delete_recipe", deletion);
assert.equal(receipt.revision, 6);
assert.deepEqual(await run("delete_recipe", deletion), receipt);
assert.equal((await get(new URL(a.url).pathname)).status, 404);
assert.equal(
  (await get("/api/recipes/" + recipeId + "?revision=1")).status,
  404,
);
assert.equal(
  (await run("list_recipes", { deleted: true })).results[0].id,
  recipeId,
);
assert.equal(
  (await run("get_recipe_version", { recipeId })).versions.length,
  6,
);
assert.equal(
  (await act("restore_recipe", 6, { restoreRevision: 1 })).revision,
  7,
);
assert.equal((await json("/api/recipes/" + recipeId)).notes.length, 2);
assert.equal(
  (await json("/api/recipes/" + recipeId + "?revision=2")).recipe.title,
  "New roast",
);
assert.equal((await get("/history/" + recipeId)).status, 200);
assert.equal((await get("/review?draft=malicious")).status, 200);
assert.equal((await get("/api/commit", { method: "POST" })).status, 410);
assert.equal((await get("/export")).status, 403);
const post = {
  method: "POST",
  headers: {
    ...headers,
    "content-type": "application/json",
    "x-recipe-action": "pantry",
    origin,
  },
  body: JSON.stringify({ baseRevision: 1, add: ["garlic"], remove: [] }),
};
assert.equal(
  (
    await get("/api/pantry", {
      ...post,
      headers: { ...post.headers, origin: "https://other.invalid" },
    })
  ).status,
  403,
);
assert.equal(
  (
    await get("/api/pantry", {
      ...post,
      headers: { ...post.headers, "oai-authenticated-user-id": "fake" },
    })
  ).status,
  403,
);
assert.equal((await get("/api/pantry", post)).status, 200);
assert.equal((await get("/api/pantry", post)).status, 409);
assert.deepEqual((await json("/api/pantry")).items, ["garlic"]);
const backup = await exportBook(db);
assert.deepEqual(
  await (await get("/export", { headers })).json(),
  JSON.parse(JSON.stringify(backup)),
);
assert.equal(
  (
    await get("/api/backup/validate", {
      method: "POST",
      headers: { ...post.headers, "x-recipe-action": "validate" },
      body: JSON.stringify(backup),
    })
  ).status,
  200,
);
if (process.argv[2])
  writeFileSync(process.argv[2], JSON.stringify(backup), { flag: "wx" });
backup.data.revisions.pop();
await assert.rejects(validateBundle(backup));
const item = {
  canonical: "peas",
  quantity: "2",
  maxQuantity: "4",
  form: "canned",
  unit: "can",
  aisle: "Canned",
  packageSize: "15 oz",
  alternatives: ["beans"],
  equivalence: "425g",
  storeHint: "Aldi",
};
const batches = [
  {
    multiplier: "1/2",
    recipe: {
      ingredients: [
        {
          items: [
            item,
            { ...item, packageSize: "10 oz" },
            {
              ...item,
              quantity: undefined,
              maxQuantity: undefined,
              line: "peas to taste",
              storeHint: "Co-op",
            },
          ],
        },
      ],
    },
  },
];
const rows = groceries(batches);
assert.equal(rows.length, 3);
const output = keepText(rows, new Set());
assert.match(output, /2 can/);
assert.match(output, /15 oz/);
assert.match(output, /to taste/);
assert.doesNotMatch(output, /425g|Aldi/);
assert.match(output, /Co-op/);
assert.equal(groceries(batches, ["peas"]).length, 0);
assert.equal(scaleLine("2 (15 oz) cans peas", [2n, 1n]), "4 (15 oz) cans peas");
assert.throws(() => groceries([{ ...batches[0], multiplier: "0" }]));
console.log(
  "PASS discovery, ordered edits, rename, history, deletion, replay, restore, pantry, estimates, backup and authorization",
);
