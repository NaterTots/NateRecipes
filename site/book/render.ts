import { esc, type Recipe, type RecordRecipe } from "./model.ts";
export function layout(title: string, body: string, showHandoff = false) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)} · Nate’s Recipes</title><link rel="stylesheet" href="/style.css"><script type="module" src="/app.js"></script></head><body><header><a class="brand" href="/">Nate’s <em>Recipes</em></a><nav aria-label="Main"><a href="/">Recipes</a><a href="/groceries">Grocery list</a><a href="/pantry">My Pantry</a></nav></header><main>${body}</main><footer>${showHandoff ? '<p><a href="/handoff">Using ChatGPT</a></p>' : ""}A household recipe book. Cooking notes are visible to readers. <a href="/review">About old draft links</a></footer></body></html>`;
}
export function recipeHTML(r: Recipe, scalable = false) {
  return `${r.photo ? `<img class="photo" src="${esc(r.photo.path)}" alt="${esc(r.photo.alt)}">` : ""}<p class="eyebrow">${r.tags.map(esc).join(" / ")}</p><h1>${esc(r.title)}</h1>${r.subtitle ? `<p class="subtitle">${esc(r.subtitle)}</p>` : ""}<p class="meta">${r.yield ? "<span data-yield>" + esc(r.yield) + "</span>" : ""}${r.yield && r.times ? " / " : ""}${esc(r.times)}</p>${scalable ? '<label class="recipe-scale screen-only" hidden>Recipe scale <select id="recipe-scale"><option value="1/4">0.25×</option><option value="1/2">0.5×</option><option value="1" selected>1×</option><option value="3/2">1.5×</option><option value="2">2×</option><option value="3">3×</option><option value="4">4×</option></select></label><p class="meta" id="scale-note" aria-live="polite" hidden></p>' : ""}<div class="ingredients">${r.ingredients
    .map(
      (g) =>
        `<section><h2>${esc(g.title)}</h2><ul>${g.items
          .map((i) => i.line)
          .map((l) => `<li>${esc(l)}</li>`)
          .join("")}</ul></section>`,
    )
    .join(
      "",
    )}</div><div class="directions">${r.instructions.map((s) => `<section><h2>${esc(s.title)}</h2><ol>${s.steps.map((s) => `<li><strong>${esc(s.lead)}</strong> ${esc(s.text)}</li>`).join("")}</ol></section>`).join("")}</div>${r.makeAhead ? `<p class="make-ahead">${esc(r.makeAhead)}</p>` : ""}${r.attribution ? `<p class="credit">${esc(r.attribution)}</p>` : ""}`;
}
export function recipePage(r: RecordRecipe, includeNotes = false) {
  return layout(
    r.recipe.title,
    `<article class="recipe">${recipeHTML(r.recipe, true)}${r.recipe.sourceUrl ? `<p class="credit"><a href="${esc(r.recipe.sourceUrl)}" rel="noreferrer">Original source</a></p>` : ""}<div class="toolbar"><button data-print>Print / Save PDF</button><button data-add="${esc(r.id)}">Add to grocery list</button><label><input id="print-notes" type="checkbox" ${includeNotes ? "checked" : ""}> Include notes in print</label></div><section class="notes ${includeNotes ? "print-notes" : ""}" id="notes"><h2>Cooking notes</h2><p class="muted">Public family notes · newest first</p>${r.notes.length ? r.notes.map((n) => `<article id="note-${esc(n.id)}"><p class="meta"><time datetime="${esc(n.createdAt)}">${esc(n.createdAt.slice(0, 10))}</time> · ${esc(n.type ?? "note")} · recipe revision ${n.revision}</p><p>${esc(n.text)}</p></article>`).join("") : "<p>No cooking notes yet.</p>"}</section><p class="meta screen-only">Recipe revision ${r.revision} · <a href="/api/recipes/${esc(r.id)}">Public recipe data</a> · <a href="/history/${esc(r.id)}">Revision history</a></p></article>`,
  );
}
export function groceryPage() {
  return layout(
    "Grocery list",
    `<div class="compact-page"><h1>Grocery list</h1><section class="meal-plan screen-only"><div class="section-heading"><h2>Meal plan</h2><div class="meal-plan-actions"><span id="meal-count" class="muted" aria-live="polite"></span><button id="clear-meal-plan" class="secondary" type="button" aria-label="Clear meal plan" disabled>Clear</button></div></div><div id="recipe-selection"></div><div id="collections"></div><label><input type="checkbox" id="include-pantry"> Include items on My Pantry</label><p>Ranges use the upper amount. Estimates below are separate from recipe requirements.</p><details id="recipe-picker" open><summary>Add recipes</summary><label for="recipe-search">Search recipes by title or tag</label><input id="recipe-search" type="search" placeholder="Find a recipe"><div id="recipe-results"></div></details></section><p id="status" role="status"></p><div class="toolbar"><button id="copy-keep">Copy for Google Keep</button><button data-print>Print / Save PDF</button></div><section id="grocery-list"></section><label class="screen-only" for="keep-text">Plain text for Keep (select and copy if needed)</label><textarea id="keep-text" class="screen-only" rows="8" readonly></textarea><aside class="shopping-hints"><details><summary>Shopping estimates</summary><div id="suggestions"></div></details><h2>Shopping notes</h2><p>Select recipes and scale each batch. Items on your <a href="/pantry">My Pantry</a> list are automatically excluded. In estimates, meat weights round to the nearest 1/4 lb; other metric conversions round to whole ounces. Garlic and lemon juice use estimated clove/fruit counts; cooked rice is converted to a dry-rice buying estimate. Use recipe cards for exact cooking amounts.</p></aside></div>`,
  );
}
