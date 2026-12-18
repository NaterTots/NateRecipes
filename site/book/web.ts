import { authorized, type Owner } from "../app/mcp/service.ts";
import type { Recipe } from "../app/mcp/domain.ts";
import { layout, recipePage, recipeHTML, groceryPage } from "./render.ts";
import { esc } from "./model.ts";
import {
  readCatalog,
  commit,
  pantryView,
  history,
  previous,
} from "./grocery-store.ts";
import { pantryRef, pantryLabel, norm } from "./shopping.ts";
import { pantryChange } from "./pantry.ts";
import { current, directory, display, link, previousSlug } from "./catalog.ts";
import { exportBook, validateBundle } from "./portable.ts";

const budget = new Map<string, { minute: number; n: number }>();
function allowed(ip: string) {
  const minute = Math.floor(Date.now() / 60000);
  let entry = budget.get(ip);
  if (!entry || entry.minute !== minute) {
    if (budget.size >= 4096) budget.delete(budget.keys().next().value!);
    entry = { minute, n: 0 };
    budget.set(ip, entry);
  }
  return ++entry.n <= 240;
}
const html = (value: string, status = 200) =>
  new Response(value, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
async function body(req: Request, limit: number) {
  const reader = req.body?.getReader();
  if (!reader) throw Error();
  const decoder = new TextDecoder();
  let text = "",
    n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((n += value.length) > limit) {
      await reader.cancel();
      throw Error();
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}
async function lookup(db: D1Database, id: string): Promise<Recipe | undefined> {
  const row = await db
    .prepare(
      "SELECT snapshot FROM (" +
        current +
        ") WHERE json_extract(snapshot,'$.id')=? OR json_extract(snapshot,'$.slug')=? OR EXISTS(SELECT 1 FROM json_each(snapshot,'$.aliases') WHERE value=? COLLATE NOCASE) ORDER BY (json_extract(snapshot,'$.id')=?) DESC,(json_extract(snapshot,'$.slug')=?) DESC,seq LIMIT 1",
    )
    .bind(id, id, id, id, id)
    .first<{ snapshot: string }>();
  if (row) return JSON.parse(row.snapshot) as Recipe;
  const old = id.match(/([a-f0-9-]{36})$/)?.[1];
  if (old && old !== id) {
    const r = await lookup(db, old);
    if (r && link(r) === "/recipes/" + id) return r;
  }
  // Some imported records use their stable ID as the stored slug. `link()`
  // derives a title-based URL for those records, so resolve that canonical
  // URL after the direct ID, slug, alias, and legacy-ID lookups miss.
  const candidates = await db
    .prepare(
      "SELECT snapshot FROM (" + current + ") ORDER BY seq DESC LIMIT 2001",
    )
    .all<{ snapshot: string }>();
  if (candidates.results.length > 2000) return undefined;
  for (const candidate of candidates.results) {
    const recipe = JSON.parse(candidate.snapshot) as Recipe;
    const path = "/recipes/" + id;
    if (
      link(recipe) === path ||
      "/recipes/" + encodeURIComponent(previousSlug(recipe)) === path
    )
      return recipe;
  }
}
async function route(req: Request, db: D1Database, owner: Owner) {
  const u = new URL(req.url),
    p = u.pathname,
    params = u.searchParams;
  if (!allowed(req.headers.get("cf-connecting-ip") || "local"))
    return error("Read budget exceeded. Retry in one minute.", 429);
  const isOwner = await authorized(req.headers, owner);
  if (req.method === "POST") {
    if (
      !["/api/pantry", "/api/grocery-config", "/api/backup/validate"].includes(
        p,
      )
    )
      return error("Use Nateâ€™s Recipes in ChatGPT. No draft was saved.", 410);
    if (
      !isOwner ||
      req.headers.get("origin") !== u.origin ||
      req.headers.get("x-recipe-action") !==
        (p === "/api/pantry"
          ? "pantry"
          : p === "/api/grocery-config"
            ? "grocery"
            : "validate") ||
      req.headers.get("content-type") !== "application/json"
    )
      return error("Owner sign-in required.", 403);
    if (p === "/api/backup/validate") {
      try {
        return Response.json(await validateBundle(await body(req, 16000000)));
      } catch {
        return error("Backup failed validation. No data changed.");
      }
    }
    const state = await readCatalog(db);
    try {
      const change =
        p === "/api/pantry"
          ? pantryChange.parse(await body(req, 64000))
          : await body(req, 800000);
      if (change.baseRevision !== state.revision)
        return error("Settings changed. Reload before saving.", 409);
      let catalog = state.catalog,
        action = "Updated My Pantry";
      if (p === "/api/pantry") {
        const ref = (v: string) =>
          catalog.pantry.find(
            (k) => norm(pantryLabel(catalog, k)) === norm(v),
          ) ?? pantryRef(catalog, v);
        const remove = new Set(change.remove.map(ref));
        catalog.pantry = [
          ...new Set([...catalog.pantry, ...change.add.map(ref)]),
        ].filter((k) => !remove.has(k));
        if (catalog.pantry.length > 300)
          return error("Keep at most 300 pantry items.");
      } else if (Number.isSafeInteger(change.restore)) {
        const old = await previous(db, change.restore);
        if (!old) return error("Unknown revision.");
        catalog = old;
        action = "Restored revision " + change.restore;
      } else {
        catalog = change.catalog;
        action = String(change.action || "Updated grocery settings");
      }
      const saved = await commit(db, state.revision, catalog, action);
      if (!saved) return error("Settings changed. Reload before saving.", 409);
      return Response.json(p === "/api/pantry" ? pantryView(saved) : saved);
    } catch (e) {
      return error(
        e instanceof Error && e.name === "Error"
          ? e.message.slice(0, 220)
          : "Check names, quantities and conversions.",
      );
    }
  }
  if (!["GET", "HEAD"].includes(req.method))
    return error("Unsupported method", 405);
  if (p === "/robots.txt")
    return new Response(
      "User-agent: *\nDisallow: /backup\nDisallow: /export\nDisallow: /review\nDisallow: /api/commit\n",
    );
  if (p === "/api/session") return Response.json({ owner: isOwner });
  if (p === "/api/pantry")
    return Response.json(pantryView(await readCatalog(db)));
  if (p === "/api/grocery-config")
    return Response.json({ ...(await readCatalog(db)), owner: isOwner });
  if (p === "/api/grocery-history" || p === "/api/grocery-inventory") {
    if (!isOwner) return error("Owner sign-in required.", 403);
    if (p.endsWith("history")) return Response.json(await history(db));
    const rows = await db.prepare(current).all<{ snapshot: string }>();
    return Response.json(
      rows.results.map((row) => {
        const { id, recipe } = display(JSON.parse(row.snapshot), u.origin);
        return {
          id,
          recipe: { title: recipe.title, ingredients: recipe.ingredients },
        };
      }),
    );
  }
  if (p === "/export") {
    if (!isOwner) return error("Owner sign-in required.", 403);
    return Response.json(await exportBook(db), {
      headers: {
        "Content-Disposition": 'attachment; filename="nates-recipes-v2.json"',
      },
    });
  }
  if (p === "/backup") {
    if (!isOwner) return error("Owner sign-in required.", 403);
    return html(
      layout(
        "Backup",
        `<h1>Recipe backup</h1><p>Keep downloads private. Includes history, receipts, pantry and photos.</p><a class="button" href="/export">Download backup</a><h2>Check a backup</h2><label>Choose an export <input id="check-backup" type="file" accept=".json"></label><p id="status" role="status">Validation only. This does not change the live database.</p>`,
      ),
    );
  }
  if (p === "/groceries") return html(groceryPage());
  if (p === "/pantry")
    return html(
      layout(
        "My Pantry",
        `<div class="compact-page"><h1>My Pantry</h1><p>These household items are visible to readers and excluded from grocery lists by default.</p><label>Add items (commas or one per line)<textarea id="pantry-add"></textarea></label><label>Remove items (commas or one per line)<textarea id="pantry-remove"></textarea></label><a id="pantry-signin" href="/signin-with-chatgpt?return_to=%2Fpantry" target="_top" hidden>Sign in as owner</a><button id="pantry-save" hidden>Save pantry changes</button><p id="status" role="status"></p><ul id="pantry-current"></ul><p class="muted">Pantry items follow your grocery aliases. A whole item covers its parts. Add just a component to keep the other parts on your shopping list.</p><p><a href="/groceries">Back to grocery list</a></p></div>`,
      ),
    );
  if (["/review", "/handoff", "/instructions.md"].includes(p))
    return html(
      layout(
        "Saving recipes",
        `<h1>Save from ChatGPT</h1><p>Old draft links no longer save recipes. Nothing was imported or changed.</p><p>Open the original conversation, select Nateâ€™s Recipes and ask it to search for the recipe before saving. Check the receipt for the recipe link.</p><a href="/">Browse recipes</a>`,
      ),
    );
  const match = p.match(/^\/(api\/recipes|recipes|history)\/([^/]{1,600})$/);
  if (match || (p === "/" && params.has("recipe"))) {
    const id = match ? decodeURIComponent(match[2]) : params.get("recipe")!;
    const rec = await lookup(db, id);
    if (!rec)
      return match?.[1] === "api/recipes"
        ? error("Recipe not found", 404)
        : html(
            layout(
              "Not found",
              '<h1>Recipe not found</h1><a href="/">Browse recipes</a>',
            ),
            404,
          );
    if (match?.[1] === "api/recipes") {
      if (!params.has("revision")) return Response.json(display(rec, u.origin));
      const n = Number(params.get("revision"));
      if (!Number.isSafeInteger(n) || n < 1) return error("Invalid revision.");
      const row = await db
        .prepare(
          "SELECT snapshot FROM revisions WHERE recipeId=? AND revision=?",
        )
        .bind(rec.id, n)
        .first<{ snapshot: string }>();
      const version: Recipe | undefined = row
        ? JSON.parse(row.snapshot)
        : undefined;
      return version && !version.deletedAt
        ? Response.json(display(version, u.origin))
        : error("Revision not found", 404);
    }
    if (match?.[1] === "history") {
      const before = Number(params.get("before") || Number.MAX_SAFE_INTEGER);
      if (!Number.isSafeInteger(before) || before < 1)
        return error("Invalid cursor.");
      const versions = (
        await db
          .prepare(
            "SELECT snapshot FROM revisions WHERE recipeId=? AND revision<? ORDER BY revision DESC LIMIT 11",
          )
          .bind(rec.id, before)
          .all<{ snapshot: string }>()
      ).results.map((v) => JSON.parse(v.snapshot) as Recipe);
      return html(
        layout(
          "Revision history",
          `<a href="${link(rec)}">Back to recipe</a><h1>${esc(rec.title)} Â· history</h1><p>Restoring in ChatGPT creates a new revision and keeps the notes.</p>${versions
            .slice(0, 10)
            .map(
              (v) =>
                `<details><summary>Revision ${v.revision} Â· ${esc(v.updatedAt.slice(0, 10))}</summary>${v.deletedAt ? "Deleted" : recipeHTML(display(v, u.origin).recipe)}</details>`,
            )
            .join(
              "",
            )}${versions.length > 10 ? `<a href="?before=${versions[9].revision}">Older revisions</a>` : ""}`,
        ),
      );
    }
    if (p !== link(rec))
      return Response.redirect(
        u.origin + link(rec) + (params.get("notes") === "1" ? "?notes=1" : ""),
        308,
      );
    return html(
      recipePage(display(rec, u.origin), params.get("notes") === "1"),
    );
  }
  if (["/", "/api/search", "/api/collections"].includes(p)) {
    const info = await directory(db, u);
    if (!info)
      return error(
        "Use up to eight ingredients, 100 search characters and pages 1 to 100.",
      );
    const { members, tags, data } = info;
    if (p === "/api/search") return Response.json(data);
    if (p === "/api/collections") return Response.json(members);
    const option = (key: string, id: string, title: string) =>
      `<option value="${esc(id)}" ${params.get(key) === id ? "selected" : ""}>${esc(title)}</option>`;
    const collections = [
      ...new Map(members.map((m) => [m.id, m.title])).entries(),
    ];
    const page = (n: number, label: string) =>
      `<a href="?${esc(new URLSearchParams({ ...Object.fromEntries(params), page: String(n) }).toString())}">${label}</a>`;
    return html(
      layout(
        "The recipe book",
        `<div class="compact-page"><h1>Recipes</h1><form class="search" action="/"><label>Find a recipe<input type="search" maxlength="100" name="q" value="${esc(params.get("q"))}" placeholder="Search titles or tags"></label><label>Ingredients, separated by commas<input name="ingredients" value="${esc(params.get("ingredients"))}" placeholder="chickpeas, garlic"></label><label>Tag<select name="tag"><option value="">All tags</option>${tags.map((t) => option("tag", t, t)).join("")}</select></label>${collections.length ? `<label>Collection<select name="collection"><option value="">All collections</option>${collections.map(([id, t]) => option("collection", id, t)).join("")}</select></label>` : ""}<button>Search</button></form>
 ${data.interpretations.length ? `<p>Ingredient interpretations: ${data.interpretations.map((a) => esc(a.alias + " = " + a.canonical + " (" + a.form + ")")).join("; ")}</p>` : ""}
 <div class="cards">${data.results.map((x) => `<a class="card" href="${esc(x.url)}"><p class="eyebrow">${x.tags.map(esc).join(" / ")}</p><h2>${esc(x.title)}</h2>${x.matches.length ? `<p>${x.matches.map((m) => esc(m.requested + ": " + (m.interpretation || "missing"))).join("<br>")}</p>` : ""}</a>`).join("") || '<p>No recipes match. <a href="/">Clear filters</a></p>'}</div>
 ${data.page > 1 ? page(data.page - 1, "Previous page") : ""} ${data.hasMore ? page(data.page + 1, "Next page") : ""}
 ${isOwner ? '<p><a href="/backup">Owner backup</a></p>' : ""}</div>`,
        true,
      ),
    );
  }
  return error("Not found", 404);
}
export async function serve(req: Request, db: D1Database, owner: Owner) {
  let response: Response;
  try {
    response = await route(req, db, owner);
  } catch {
    response = error(
      "Could not complete this request. Reload and check the latest state.",
      503,
    );
  }
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Robots-Tag", "noindex, nofollow");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set(
    "Content-Security-Policy",
    "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'",
  );
  return new Response(req.method === "HEAD" ? null : response.body, {
    status: response.status,
    headers,
  });
}
