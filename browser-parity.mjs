// Local fixture-only comparison. No credentials or deployed endpoints.
import { readFileSync, readdirSync, mkdirSync } from "node:fs";
import { Miniflare } from "./site/node_modules/miniflare/dist/src/index.js";
import { chromium } from "../NateRecipesGPT/node_modules/playwright/index.mjs";
import { groceries as legacy } from "../NateRecipesGPT/src/grocery.ts";
import { groceries } from "./site/book/grocery.ts";
import { digest } from "./site/app/mcp/service.ts";
import assert from "node:assert/strict";
const seeds = JSON.parse(
  readFileSync("../NateRecipesGPT/seed/recipes.json", "utf8"),
);
const origin = "https://local.invalid",
  dir = process.argv[2] || "artifacts";
mkdirSync(dir, { recursive: true });
const root = "site/dist/server/";
const mf = new Miniflare({
  modules: [
    "index.js",
    ...readdirSync(root, { recursive: true }).filter(
      (p) => p.endsWith(".js") && p !== "index.js",
    ),
  ].map((p) => ({ type: "ESModule", path: root + p })),
  compatibilityDate: "2026-05-15",
  compatibilityFlags: ["nodejs_compat"],
  d1Databases: ["DB"],
  bindings: {
    RECIPE_OWNER: "fixture@example.invalid",
    RECIPE_OWNER_DIGEST: await digest("fixture"),
  },
});
const owner = {
  "oai-authenticated-user-id": "fixture",
  "oai-authenticated-user-email": "fixture@example.invalid",
};
let browser;
try {
  const db = await mf.getD1Database("DB");
  for (const file of readdirSync("site/drizzle")
    .filter((f) => f.endsWith(".sql"))
    .sort())
    for (const sql of readFileSync("site/drizzle/" + file, "utf8").split(
      "--> statement-breakpoint",
    ))
      await db.prepare(sql.trim()).run();
  const rpc = async (name, args) => {
    const response = await mf.dispatchFetch(origin + "/mcp", {
      method: "POST",
      headers: { ...owner, "content-type": "application/json" },
      body: JSON.stringify({
        id: 1,
        jsonrpc: "2.0",
        method: "tools/call",
        params: {
          name,
          arguments: { ...args, requestId: crypto.randomUUID() },
        },
      }),
    });
    const result = (await response.json()).result.structuredContent;
    assert.equal(result.status, "ok", JSON.stringify(result));
    return result;
  };
  const cards = [],
    newRecords = [];
  for (const [position, { recipe, id }] of seeds.entries()) {
    const { times, ingredients, instructions, ...meta } = recipe;
    const created = await rpc("create_recipe", {
      recipe: {
        ...meta,
        originalTimes: times,
        collections: [
          { title: "Thanksgiving 2026", position, id: "thanksgiving-2026" },
        ],
        ingredientGroups: ingredients.map((g) => ({
          heading: g.title,
          ingredients: g.items.map(({ canonical, maxQuantity, ...i }) => ({
            ...i,
            canonicalName: canonical,
          })),
        })),
        instructionGroups: instructions.map((g) => ({
          heading: g.title,
          steps: g.steps,
        })),
      },
    });
    cards.push({ ...created, id });
    const response = await mf.dispatchFetch(
      origin + "/api/recipes/" + created.recipeId,
    );
    assert.equal(response.status, 200);
    newRecords.push(await response.json());
  }
  const checks = [
    /^chickpeas \(canned\), 2 can/,
    /^garlic, 4 clove/,
    /^heavy cream, 1\/3 cup/,
    /^white cheddar, 1\/3 cup/,
    /yellow mustard/,
    /whole-grain mustard/,
  ];
  for (const [fn, records] of [
    [legacy, seeds],
    [groceries, newRecords],
  ]) {
    const labels = fn(
      records.map((v) => ({ recipe: v.recipe, multiplier: "1" })),
    ).map((v) => v.label);
    for (const re of checks)
      assert(
        labels.some((l) => re.test(l)),
        String(re) + " " + labels.join(" | "),
      );
    assert(
      fn([{ recipe: records[2].recipe, multiplier: "1/2" }]).some((v) =>
        /^heavy cream, 1\/6 cup/.test(v.label),
      ),
    );
    console.log(
      "PASS grocery baseline",
      fn === legacy ? "legacy" : "new",
      labels.length,
    );
  }
  const long = await rpc("create_recipe", {
    recipe: {
      title: "Long synthetic recipe",
      ingredientGroups: [
        { heading: "Main", ingredients: [{ line: "1 pear" }] },
      ],
      instructionGroups: [
        {
          heading: "Method",
          steps: Array.from(
            { length: 55 },
            (_, n) =>
              "Step " +
              (n + 1) +
              " " +
              "Stir gently and fold until smooth. ".repeat(4),
          ),
        },
      ],
    },
  });
  const note = await rpc("append_note", {
    recipeId: cards[3].recipeId,
    expectedRevision: 1,
    text: "Half the berbere worked better.",
  });
  const after = await (
    await mf.dispatchFetch(origin + "/api/recipes/" + note.recipeId)
  ).json();
  assert.deepEqual(after.recipe, newRecords[3].recipe);
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 1366, height: 880 },
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", async (route) => {
    const request = route.request(),
      u = new URL(request.url());
    if (u.origin !== origin) return route.abort();
    if (
      ["/app.js", "/style.css", "/fonts.css", "/favicon.svg"].includes(
        u.pathname,
      )
    )
      return route.fulfill({ path: "site/dist/client" + u.pathname });
    const res = await mf.dispatchFetch(request.url(), {
      method: request.method(),
      headers: request.headers(),
      body: request.postData() ?? undefined,
    });
    await route.fulfill({
      status: res.status,
      headers: {
        "content-type": res.headers.get("content-type") || "text/plain",
        ...(res.headers.has("location")
          ? { location: res.headers.get("location") }
          : {}),
      },
      body: await res.text(),
    });
  });
  const pdf = async (name) =>
    page.pdf({
      path: dir + "/" + name + ".pdf",
      preferCSSPageSize: true,
      printBackground: true,
    });
  await page.goto(origin);
  assert.equal(await page.locator(".card").count(), 6);
  await page.fill("[name=q]", "nonexistent");
  await page.press("[name=q]", "Enter");
  await page.getByText("No recipes match.", { exact: false }).waitFor();
  await page.goBack();
  await page.goto(origin);
  const tag = seeds[0].recipe.tags[0];
  const filtered = await (
    await mf.dispatchFetch(
      origin + "/api/search?tag=" + encodeURIComponent(tag),
    )
  ).json();
  assert(
    filtered.results.length &&
      filtered.results.every((r) => r.tags.includes(tag)),
  );
  await page.locator("[name=collection]").selectOption("thanksgiving-2026");
  await page.getByRole("button", { name: "Search" }).click();
  await page.waitForURL(/collection=thanksgiving/);
  assert.deepEqual(
    await page.locator(".card h2").allTextContents(),
    seeds.map((x) => x.recipe.title),
  );
  for (const card of cards) {
    await page.goto(card.url);
    assert((await page.locator("strong").count()) > 0);
    await pdf(card.id);
    if (card.id === "honey-berbere-carrots") {
      await page.check("#print-notes");
      await pdf("with-notes");
    }
  }
  await page.goto(long.url);
  await pdf("long");
  await page.goto(origin + "/groceries");
  await page.getByRole("button", { name: "Add Thanksgiving 2026" }).click();
  await page.waitForFunction(() =>
    document.querySelector("#meal-count").textContent.startsWith("5"),
  );
  const text = await page.inputValue("#keep-text");
  for (const re of checks)
    assert(
      text.split("\n").some((l) => re.test(l)),
      String(re),
    );
  assert(text.split("\n").every((l) => l && !/^[•\-\s□]/.test(l)));
  await pdf("thanksgiving-groceries");
  await page
    .locator(".grocery-item")
    .filter({ hasText: "heavy cream" })
    .locator("input")
    .uncheck();
  await page.reload();
  await page.waitForFunction(
    () => document.querySelector("#keep-text").value.length > 0,
  );
  assert.doesNotMatch(await page.inputValue("#keep-text"), /heavy cream/);
  await pdf("excluded");
  await page.getByRole("button", { name: "Copy for Google Keep" }).click();
  await page.waitForFunction(
    () => document.querySelector("#status").textContent.length > 0,
  );
  const status = await page.innerText("#status");
  if (status.includes("Clipboard unavailable"))
    assert(
      await page.evaluate(() => {
        const f = document.getElementById("keep-text");
        return f.selectionStart === 0 && f.selectionEnd === f.value.length;
      }),
    );
  else assert.match(status, /Copied/);
  const savedPantry = await mf.dispatchFetch(origin + "/api/pantry", {
    method: "POST",
    headers: {
      ...owner,
      origin,
      "content-type": "application/json",
      "x-recipe-action": "pantry",
    },
    body: JSON.stringify({ baseRevision: 1, add: ["chickpeas"], remove: [] }),
  });
  assert.equal(savedPantry.status, 200);
  await page.reload();
  await page.waitForFunction(
    () => document.querySelector("#keep-text").value.length > 0,
  );
  assert.doesNotMatch(await page.inputValue("#keep-text"), /chickpeas/);
  await pdf("pantry-excluded");
  await page.check("#include-pantry");
  assert.match(await page.inputValue("#keep-text"), /chickpeas/);
  await page.setViewportSize({ width: 393, height: 852 });
  for (const [name, url] of [
    ["catalog", origin],
    ["detail", cards[0].url],
    ["list", origin + "/groceries"],
    ["pantry", origin + "/pantry"],
  ]) {
    await page.goto(url);
    if (name === "list")
      await page.waitForFunction(
        () => document.querySelector("#keep-text").value.length > 0,
      );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name + " overflows",
    );
    await page.screenshot({ path: dir + "/" + name + ".png" });
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS browser ordering, note preservation, reload, exclusion, Keep and 393px layout",
  );
} finally {
  await browser?.close();
  await mf.dispose();
}
