import { chromium } from "../NateRecipesGPT/node_modules/playwright/index.mjs";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const origin = new URL(process.argv[2]).origin;
const token = readFileSync(0, "utf8").trim();
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 393, height: 852 },
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(8000);
  await page.route("**/*", async (route) => {
    const req = route.request();
    if (
      new URL(req.url()).origin !== origin ||
      req.method() !== "GET" ||
      req.redirectedFrom()
    )
      return route.abort();
    await route.continue({
      headers: {
        ...req.headers(),
        "OAI-Sites-Authorization": "Bearer " + token,
      },
    });
  });
  page.on("response", (r) =>
    console.log(new URL(r.url()).pathname, r.status()),
  );
  const res = await page.goto(origin);
  assert.equal(res.status(), 200);
  assert.equal(await page.locator(".card").count(), 2);
  await page.fill("[name=ingredients]", "pears");
  await page.getByRole("button", { name: "Search" }).click();
  await page.waitForURL(/ingredients=pears/);
  assert.equal(await page.locator(".card").count(), 2);
  const result = await page.evaluate(async () => {
    const r = await fetch("/api/search?ingredients=pears");
    return r.ok ? (await r.json()).results : [];
  });
  assert.equal(result.length, 2);
  for (const hit of result) {
    await page.goto(hit.url);
    assert.match(await page.innerText("main"), /Try chilled\./);
    assert.match(await page.innerText("main"), /2 tbsp honey/);
    await page.goto(origin + "/history/" + hit.id);
    assert.equal(await page.locator("details").count(), 3);
  }
  await page.goto(origin + "/groceries");
  await page.locator("[data-pick]").first().click();
  await page.locator("[data-pick]").first().click();
  await page.waitForFunction(() =>
    document.querySelector("#meal-count").textContent.startsWith("2"),
  );
  const list = await page.inputValue("#keep-text");
  assert.match(list, /16/);
  assert.match(list, /1 cup/);
  await page.reload();
  await page.waitForFunction(() =>
    document.querySelector("#meal-count").textContent.startsWith("2"),
  );
  assert.equal(await page.inputValue("#keep-text"), list);
  console.log(
    "PASS live browser search, both cards, history, grocery and reload",
  );
} finally {
  await browser.close();
}
