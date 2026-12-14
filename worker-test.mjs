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
  for (const sql of readFileSync(
    "drizzle/0000_certain_network.sql",
    "utf8",
  ).split("--> statement-breakpoint"))
    await db.prepare(sql.trim()).run();
  const fetchPage = async (path = "/") => {
    const res = await mf.dispatchFetch("https://example.invalid" + path);
    assert.equal(res.status, 200);
    return res.text();
  };
  assert.match(await fetchPage(), /Recipe box/);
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
    5,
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
  const html = await fetchPage("/?recipe=" + saved.recipeId);
  assert.match(html, /Synthetic pears/);
  assert.doesNotMatch(html, /private-test|rawHints|owner@example/);
  console.log(
    "PASS built Worker anonymous list and detail, discovery, simulated non-owner denied, owner write, public DTO",
  );
} finally {
  await mf.dispose();
}
