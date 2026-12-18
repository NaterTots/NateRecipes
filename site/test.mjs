import assert from "node:assert/strict";
import { clean, adapter, dump } from "./storage.mjs";
import { call, digest, authorized, publicPage } from "./app/mcp/service.ts";
import { normalize, tools } from "./app/mcp/domain.ts";
import { slug } from "./book/catalog.ts";
const sql = clean(),
  db = adapter(sql);
import { handle } from "./app/mcp/handler.ts";
const owner = {
    email: "test@example.invalid",
    actor: await digest("owner-id"),
  },
  identity = new Headers({
    "oai-authenticated-user-id": "owner-id",
    "oai-authenticated-user-email": owner.email,
  });
const run = (name, args) =>
  call(db, name, args, identity, owner, "https://example.invalid");
const get = async (recipeId) => (await run("get_recipe", { recipeId })).recipe;
const hit = (query) => run("search_recipes", { query });
assert.equal(tools.length, 13);
assert.equal(
  slug({
    id: "honey-berbere-carrots",
    slug: "honey-berbere-carrots",
    title: "Honey-Berbere Carrots",
  }),
  "honey-berbere-carrots",
  "migration IDs that already match the title slug should not be duplicated",
);
assert.equal(
  slug({ id: "recipe-uuid", slug: "recipe-uuid", title: "Honey Berbere" }),
  "honey-berbere-recipe-uuid",
  "new UUID-backed recipes retain an unambiguous title slug",
);
const h = new Headers();
assert(!(await authorized(h, owner)));
h.set("oai-authenticated-user-id", "fake");
h.set("oai-authenticated-user-email", "other");
assert(!(await authorized(h, owner)));
assert(!(await authorized(h)));
assert(!(await authorized(identity, { email: owner.email })));
assert(!(await authorized(identity, { actor: owner.actor })));
assert(await authorized(identity, owner));
assert.equal(
  (await call(db, "create_recipe", {}, new Headers(), owner, "")).status,
  "unauthorized",
);
assert.equal((await hit("missing")).match, "empty");
const n = (line, unit, quantity) =>
  normalize({ line, unit, quantity }, "line", []);
for (const v of ["6–8", "6-8"])
  assert.deepEqual(n(v + " chicken pieces", "").quantity, {
    min: { numerator: 6, denominator: 1 },
    max: { numerator: 8, denominator: 1 },
  });
for (const v of ["1½", "1 1/2"])
  assert.deepEqual(n(v + " tablespoons oil").quantity, {
    numerator: 3,
    denominator: 2,
  });
assert.deepEqual(n("½ cup yogurt").quantity, { numerator: 1, denominator: 2 });
assert.deepEqual(n("0.75 cup rice").quantity, { numerator: 3, denominator: 4 });
assert.equal(n("1 tablespoons oil").unit, "tbsp");
assert.equal(n("salt to taste").quantity, null);
assert.equal(n("6 pieces", "").unit, null);
assert.equal(n("1 egg").aisle, "Uncategorized");
for (const line of ["3/0 cup", "-1 egg", "8–6 pieces"])
  assert.throws(() => n(line));
const recipe = {
  title: "Yogurt chicken",
  sourceUrl: "https://example.org/test#part",
  attribution: "Synthetic",
  ingredientGroups: [
    {
      heading: "Main",
      ingredients: [
        { line: "6–8 chicken pieces", unit: "" },
        { line: "½ cup yogurt" },
        { line: "1 1/2 tbsp olive oil" },
        { line: "salt to taste" },
      ],
    },
  ],
  instructionGroups: [{ heading: "Method", steps: ["Mix and roast."] }],
};
const create = (requestId, patch = {}) =>
  run("create_recipe", { requestId, recipe: { ...recipe, ...patch } });
assert.equal((await create("a", { title: "" })).status, "validation_error");
assert.equal(
  (
    await create("a", {
      ingredientGroups: [
        { heading: "Bad", ingredients: [{ line: "oil", quantity: "3/0" }] },
      ],
    })
  ).status,
  "validation_error",
);
assert.equal(dump(sql).revisions.length, 0);
const result = await create("a");
assert.equal(result.status, "ok");
assert.equal(
  result.url,
  `https://example.invalid/recipes/yogurt-chicken-${result.recipeId}`,
);
assert.deepEqual(await create("a"), result);
assert.equal(
  (await create("a", { title: "Other" })).status,
  "revision_conflict",
);
assert.equal(
  (await create("b", { title: "  YOGURT  Chicken ", sourceUrl: undefined }))
    .status,
  "possible_duplicate",
);
assert.equal(
  (await create("c", { title: "Other", sourceUrl: "https://example.org/test" }))
    .recipeId,
  result.recipeId,
);
assert.equal(
  (await get(result.recipeId)).ingredientGroups[0].ingredients[0].line,
  "6–8 chicken pieces",
);
const salmon = (
    await create("fish", {
      title: "Synthetic salmon",
      ingredientGroups: [
        {
          heading: "Salmon",
          ingredients: [{ line: "2 salmon fillets" }, { line: "half a lemon" }],
        },
      ],
      sourceUrl: undefined,
      instructionGroups: [{ heading: "Method", steps: ["One", "Two"] }],
    })
  ).recipeId,
  carrots = (
    await create("veg", { title: "Synthetic carrots", sourceUrl: undefined })
  ).recipeId,
  old = await get(salmon),
  car = await get(carrots);
const update = (requestId, expectedRevision, changes, recipeId = salmon) =>
  run("update_recipe", { recipeId, requestId, expectedRevision, changes });
const side = [
  {
    op: "append_ingredient_group",
    group: {
      heading: "Fingerling potatoes",
      ingredients: [
        { line: "1½ lb potatoes" },
        { line: "1 tbsp olive oil" },
        { line: "1 tsp garlic powder" },
      ],
    },
  },
  {
    op: "insert_step",
    groupId: "sg0",
    position: "after",
    stepId: "s0_1",
    text: "Air fry potatoes at 400°F for 18–22 minutes.",
  },
  { op: "set_times", times: { total: "25–30 minutes" } },
];
assert.equal((await update("missing", 1, side, "missing")).status, "not_found");
const potato = await update("side", 1, side);
assert.equal(potato.revision, 2);
assert.deepEqual(await update("side", 1, side), potato);
const after = await get(salmon);
assert.deepEqual(after.ingredientGroups[0], old.ingredientGroups[0]);
assert.deepEqual(
  after.instructionGroups[0].steps.slice(0, 2),
  old.instructionGroups[0].steps,
);
assert.equal(after.times.total, "25–30 minutes");
assert.equal(after.ingredientGroups.length, 2);
const note = {
  recipeId: carrots,
  requestId: "note",
  expectedRevision: 1,
  text: "Half the berbere worked better.",
};
const saved = await run("append_note", note);
assert.deepEqual(await run("append_note", note), saved);
const next = await get(carrots);
assert.equal(next.notes.length, 1);
assert.equal(next.notes[0].id, saved.noteId);
assert.deepEqual(
  { ...next, revision: 1, updatedAt: car.updatedAt, notes: [] },
  car,
);
const tag = [{ op: "append_tag", tag: "trial" }];
assert.equal(
  (
    await update("bad", 2, [
      ...tag,
      { op: "replace_step", stepId: "wrong", text: "bad" },
    ])
  ).status,
  "not_found",
);
assert.deepEqual(await get(salmon), after);
const race = await Promise.all(
  ["race1", "race2"].map((k) => update(k, 2, [{ op: "append_tag", tag: k }])),
);
assert.deepEqual(race.map((r) => r.status).sort(), ["ok", "revision_conflict"]);
assert.equal((await get(salmon)).tags.length, 1);
assert.equal(
  (
    await update("other", 3, [
      { op: "replace_step", stepId: "s0_0", text: "Sear." },
      {
        op: "replace_ingredient",
        ingredientId: "i0_0",
        ingredient: { line: "3 salmon fillets" },
      },
      { op: "add_ingredient", groupId: "ig0", ingredient: { line: "pepper" } },
    ])
  ).revision,
  4,
);
assert.equal(n("400ml juice").unit, "ml");
assert.equal(n("2 (14 oz) cans tomatoes").packageSize, "14 oz");
assert.equal((await hit("synthetic")).match, "ambiguous");
assert.equal(
  (await run("search_recipes", { query: "synthetic", limit: 1 })).cursor,
  1,
);
assert.equal(
  (await create("sim", { title: "Chicken, yogurt", sourceUrl: undefined }))
    .status,
  "possible_duplicate",
);
assert.equal(
  (
    await run("create_recipe", {
      requestId: "copy",
      recipe,
      intentionalVariant: true,
    })
  ).status,
  "ok",
);
assert(!JSON.stringify(await publicPage(db)).includes("rawHints"));
const rpc = async (headers, name, args) =>
  handle(
    new Request("https://example.invalid/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify({
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
      }),
    }),
    db,
    owner,
  );
const count = dump(sql).revisions.length;
for (const name of [
  "create_recipe",
  "append_note",
  "update_recipe",
  "delete_recipe",
  "restore_recipe",
]) {
  for (const headers of [
    {},
    { "x-user": owner.email },
    Object.fromEntries(h),
    {
      ...Object.fromEntries(identity),
      "oai-authenticated-user-id": "impostor",
    },
    {
      ...Object.fromEntries(identity),
      "oai-authenticated-user-email": "other@example.invalid",
    },
    { "oai-authenticated-user-email": owner.email },
  ]) {
    assert.equal(
      (await (await rpc(headers, name, {})).json()).result.structuredContent
        .status,
      "unauthorized",
    );
  }
  assert.equal(
    (
      await rpc(
        { ...Object.fromEntries(identity), origin: "https://evil.invalid" },
        name,
        {},
      )
    ).status,
    403,
  );
}
assert.equal(
  (
    await (
      await rpc(Object.fromEntries(identity), "get_recipe", {
        recipeId: salmon,
      })
    ).json()
  ).result.structuredContent.recipe.revision,
  4,
);
assert.equal(dump(sql).revisions.length, count);
sql.exec(
  "CREATE TRIGGER fault BEFORE INSERT ON revisions BEGIN SELECT RAISE(ABORT,'fault'); END",
);
assert.equal((await update("retry", 4, tag)).status, "retryable_error");
assert.equal(dump(sql).revisions.length, count);
sql.exec("DROP TRIGGER fault");
assert.equal((await update("retry", 4, tag)).revision, 5);
const restored = clean(":memory:", JSON.parse(JSON.stringify(dump(sql))));
assert.deepEqual(dump(restored), dump(sql));
assert.equal(
  restored.prepare("PRAGMA integrity_check").get().integrity_check,
  "ok",
);
assert.deepEqual(
  await call(adapter(restored), "append_note", note, identity, owner, ""),
  saved,
);
console.log(
  "PASS normalization, search, writes, authorization, races, rollback, replay and restore",
  dump(sql).revisions.length,
);
