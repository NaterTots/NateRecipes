import { Miniflare } from "./site/node_modules/miniflare/dist/src/index.js";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { digest } from "./site/app/mcp/service.ts";
process.chdir("site");
const mf = new Miniflare({
  modules: [
    "index.js",
    ...readdirSync("dist/server", { recursive: true }).filter(
      (p) => p.endsWith(".js") && p !== "index.js",
    ),
  ].map((p) => ({ type: "ESModule", path: "dist/server/" + p })),
  compatibilityDate: "2026-05-15",
  compatibilityFlags: ["nodejs_compat"],
  d1Databases: ["DB"],
  bindings: {
    RECIPE_OWNER: "owner@example.invalid",
    RECIPE_OWNER_DIGEST: await digest("test"),
  },
});
try {
  const db = await mf.getD1Database("DB");
  for (const file of readdirSync("drizzle")
    .filter((f) => f.endsWith(".sql"))
    .sort())
    for (const sql of readFileSync("drizzle/" + file, "utf8").split(
      "--> statement-breakpoint",
    ))
      await db.prepare(sql.trim()).run();
  const fetchPage = async (path = "/") => {
    const res = await mf.dispatchFetch("https://example.invalid" + path);
    assert.equal(res.status, 200);
    return res.text();
  };
  assert.match(await fetchPage(), /Nate’s Recipes/);
  const recipe = {
    title: "Synthetic pears",
    ingredientGroups: [
      { heading: "Fruit", ingredients: [{ line: "½ cup pears" }] },
    ],
    instructionGroups: [{ heading: "Method", steps: ["Mix"] }],
  };
  async function rpc(email, method = "tools/call", id = "test") {
    const response = await mf.dispatchFetch("https://example.invalid/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "oai-authenticated-user-id": id,
        "oai-authenticated-user-email": email,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        method,
        id: 1,
        params: {
          name: "create_recipe",
          arguments: { requestId: "private-test", recipe },
        },
      }),
    });
    assert.equal(response.status, 200);
    return (await response.json()).result;
  }
  assert.equal(
    (await rpc("other@example.invalid", "tools/list")).tools.length,
    9,
  );
  assert.equal(
    (await rpc("other@example.invalid")).structuredContent.status,
    "unauthorized",
  );
  assert.equal(
    (await rpc("owner@example.invalid", "tools/call", "impostor"))
      .structuredContent.status,
    "unauthorized",
  );
  const saved = (await rpc("owner@example.invalid")).structuredContent;
  assert.equal(saved.status, "ok");
  const html = await fetchPage(new URL(saved.url).pathname);
  assert.match(html, /Synthetic pears/);
  const owner = {
    "oai-authenticated-user-id": "test",
    "oai-authenticated-user-email": "owner@example.invalid",
  };
  const url = "https://example.invalid";
  assert.equal((await mf.dispatchFetch(url + "/export")).status, 403);
  const pantry = {
    method: "POST",
    headers: {
      ...owner,
      origin: url,
      "content-type": "application/json",
      "x-recipe-action": "pantry",
    },
    body: JSON.stringify({ baseRevision: 1, add: ["pear"], remove: [] }),
  };
  assert.equal(
    (
      await mf.dispatchFetch(url + "/api/pantry", {
        ...pantry,
        headers: { ...pantry.headers, origin: "https://foreign.invalid" },
      })
    ).status,
    403,
  );
  assert.equal(
    (await mf.dispatchFetch(url + "/api/pantry", pantry)).status,
    200,
  );
  const exported = await mf.dispatchFetch(url + "/export", { headers: owner });
  assert.equal(exported.status, 200);
  const bundle = await exported.json();
  assert.equal(bundle.manifest.revisions, 1);
  assert.equal(bundle.manifest.pantry, 1);
  assert.equal(
    (
      await mf.dispatchFetch(url + "/api/backup/validate", {
        method: "POST",
        headers: { ...pantry.headers, "x-recipe-action": "validate" },
        body: JSON.stringify(bundle),
      })
    ).status,
    200,
  );
  assert.equal(
    (await mf.dispatchFetch(url + "/api/search?ingredients=pears")).status,
    200,
  );
  assert.doesNotMatch(html, /private-test|rawHints|owner@example/);
  console.log(
    "PASS built Worker anonymous list and detail, discovery, simulated non-owner denied, owner write, public DTO",
  );
} finally {
  await mf.dispose();
}
