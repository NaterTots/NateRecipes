import { mountAdmin } from "./grocery-admin.ts";
import { scaleLine } from "./scale.ts";
import { pantryQuery, pantryChange } from "./pantry.ts";
import { esc, type RecordRecipe } from "./model.ts";

import { rat, groceries, keepText, type Grocery } from "./grocery.ts";

const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
const status = (s: string) => {
  if ($("#status")) $("#status").textContent = s;
};
async function api(path: string, options?: RequestInit) {
  const r = await fetch(path, options);
  const d: any = await r.json();
  if (!r.ok) throw Error(d.error ?? "Request failed; retry later.");
  return d;
}
const scale = document.querySelector(
  "select#recipe-scale",
) as HTMLSelectElement | null;
if (scale) {
  const lines = Array.from(
    document.querySelectorAll(".recipe .ingredients li, .recipe [data-yield]"),
    (node) => ({ node, text: node.textContent ?? "" }),
  );
  const note = $("#scale-note");
  const updateScale = () => {
    const factor = rat(scale.value);
    for (const { node, text } of lines)
      node.textContent = scaleLine(
        text,
        factor,
        node.hasAttribute("data-yield"),
      );
    note.hidden = scale.value === "1";
    note.textContent = note.hidden
      ? ""
      : scale.selectedOptions[0].text +
        " batch · Directions and cooking times are for 1×. Check amounts in the directions against the scaled ingredients.";
  };
  scale.parentElement!.hidden = false;
  scale.addEventListener("change", updateScale);
  updateScale();
}
document
  .querySelectorAll("[data-print]")
  .forEach((b) => b.addEventListener("click", () => window.print()));
$("#print-notes")?.addEventListener("change", () =>
  $(".notes").classList.toggle(
    "print-notes",
    $<HTMLInputElement>("#print-notes").checked,
  ),
);
function stored<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
document.querySelectorAll<HTMLElement>("[data-add]").forEach((b) =>
  b.addEventListener("click", () => {
    const selected = stored<Record<string, string>>("selection", {});
    selected[b.dataset.add!] = scale?.value || "1";
    localStorage.setItem("selection", JSON.stringify(selected));
    location.href = "/groceries";
  }),
);
if (location.pathname === "/groceries")
  void (async () => {
    try {
      let selected = stored<Record<string, string>>("selection", {});
      let excluded = new Set(stored<string[]>("excluded", []));
      let records: RecordRecipe[] = [];
      let rows: Grocery[] = [];
      let valid = true;
      const found: any[] = [];
      for (let page = 1; page <= 100; page++) {
        const data = await api("/api/search?page=" + page);
        found.push(...data.results);
        if (!data.hasMore) break;
      }
      const state = await api("/api/grocery-config");
      // Older lists stored the form separately. Preserve their exclusions.
      for (const key of [...excluded]) {
        try {
          const [base, form, ...rest] = JSON.parse(key);
          if (form) {
            const id = base + " (" + form + ")";
            if (
              state.catalog.products.some((p: { id: string }) => p.id === id)
            ) {
              excluded.delete(key);
              excluded.add(JSON.stringify([id, "", ...rest]));
            }
          }
        } catch {
          excluded.delete(key);
        }
      }
      const batches = () =>
        records
          .filter((r) => selected[r.id])
          .map((r) => ({
            id: r.id,
            recipe: r.recipe,
            multiplier: selected[r.id],
          }));
      const toggle = $<HTMLInputElement>("#include-pantry");
      toggle.checked = stored("include-pantry", false);
      toggle.disabled = false;
      toggle.onchange = () => {
        localStorage.setItem("include-pantry", JSON.stringify(toggle.checked));
        draw();
      };
      const members: { id: string; title: string; recipe_id: string }[] =
        await api("/api/collections");
      for (const id of new Set(members.map((m) => m.id))) {
        if (id === "thanksgiving-2026") continue;
        const group = members.filter((m) => m.id === id),
          button = document.createElement("button");
        button.textContent = "Add " + group[0].title;
        button.className = "secondary";
        button.onclick = async () => {
          button.disabled = true;
          try {
            for (const m of group) await loadRecipe(m.recipe_id);
            for (const m of group) selected[m.recipe_id] ??= "1";
            const ordered = group.map((m) => m.recipe_id);
            records = [
              ...records.filter((r) => !ordered.includes(r.id)),
              ...ordered.map((id) => records.find((r) => r.id === id)!),
            ];
            selected = Object.fromEntries(
              records
                .filter((r) => selected[r.id])
                .map((r) => [r.id, selected[r.id]]),
            );
            drawSelection();
            draw();
          } catch (e) {
            status((e as Error).message);
          } finally {
            button.disabled = false;
          }
        };
        $("#collections").appendChild(button);
      }
      async function loadRecipe(id: string) {
        if (!records.some((r) => r.id === id))
          records.push(await api("/api/recipes/" + id));
      }
      for (const id of Object.keys(selected)) {
        if (found.some((r) => r.id === id)) await loadRecipe(id);
        else delete selected[id];
      }
      function drawResults() {
        const query = $<HTMLInputElement>("#recipe-search")
          .value.trim()
          .toLowerCase();
        const matches = found.filter(
          (r) =>
            !selected[r.id] &&
            [r.title, ...r.tags].join(" ").toLowerCase().includes(query),
        );
        $("#recipe-results").innerHTML =
          matches
            .slice(0, 8)
            .map(
              (r) =>
                `<div class="recipe-result"><span>${esc(r.title)}</span><button class="secondary" data-pick="${esc(r.id)}" aria-label="Add ${esc(r.title)}">Add</button></div>`,
            )
            .join("") +
          (matches.length > 8
            ? '<p class="muted">Search to narrow down more recipes.</p>'
            : matches.length
              ? ""
              : '<p class="muted">No more matching recipes.</p>');
      }
      function drawSelection() {
        const meals = records.filter((r) => selected[r.id]);
        $("#meal-count").textContent = meals.length + " recipes";
        $<HTMLButtonElement>("#clear-meal-plan").disabled = meals.length === 0;
        $("#recipe-selection").innerHTML =
          meals
            .map(
              (r) =>
                `<div class="planned-recipe"><a href="${esc(r.url)}">${esc(r.recipe.title)}</a><details><summary>${esc(selected[r.id])}\u00d7 batch</summary><label>Batch multiplier<input aria-label="Multiplier for ${esc(r.recipe.title)}" data-scale="${esc(r.id)}" value="${esc(selected[r.id])}" list="scales"></label></details><button class="secondary" data-remove="${esc(r.id)}" aria-label="Remove ${esc(r.recipe.title)}">Remove</button></div>`,
            )
            .join("") +
          '<datalist id="scales"><option value="1/2"><option value="1"><option value="2"></datalist>' +
          (meals.length
            ? ""
            : '<p class="muted">Add recipes to build your meal plan.</p>');
        drawResults();
      }
      $("#clear-meal-plan").addEventListener("click", () => {
        selected = {};
        excluded.clear();
        $<HTMLInputElement>("#recipe-search").value = "";
        $<HTMLDetailsElement>("#recipe-picker").open = true;
        drawSelection();
        draw();
      });
      $("#recipe-search").addEventListener("input", drawResults);
      $("#recipe-results").addEventListener("click", async (ev) => {
        const button = (ev.target as HTMLElement).closest<HTMLButtonElement>(
          "[data-pick]",
        );
        if (!button) return;
        button.disabled = true;
        try {
          await loadRecipe(button.dataset.pick!);
          selected[button.dataset.pick!] = "1";
          drawSelection();
          draw();
        } catch (e) {
          status((e as Error).message);
          button.disabled = false;
        }
      });
      $("#recipe-selection").addEventListener("click", (ev) => {
        const button = (ev.target as HTMLElement).closest<HTMLElement>(
          "[data-remove]",
        );
        if (button) {
          delete selected[button.dataset.remove!];
          drawSelection();
          draw();
        }
      });
      function draw() {
        try {
          const omitted = toggle.checked ? [] : state.catalog.pantry;
          const matched = new Set<string>();
          rows = groceries(
            batches(),
            omitted,
            "shopping",
            matched,
            state.catalog,
          );
          $("#pantry-matches").textContent = matched.size
            ? "Excluded by My Pantry (" +
              matched.size +
              ") - " +
              [...matched].sort().join(", ")
            : "";
          valid = true;
          localStorage.setItem("selection", JSON.stringify(selected));
          localStorage.setItem("excluded", JSON.stringify([...excluded]));
          $("#breakdown-hint").hidden = !rows.length;
          const expanded = new Set(
            Array.from(
              document.querySelectorAll<HTMLDetailsElement>(
                "#grocery-list details[open]",
              ),
              (d) => d.dataset.key,
            ),
          );
          const includedAisles = new Set(
            rows.filter((r) => !excluded.has(r.key)).map((r) => r.aisle),
          );
          let last = "";
          $("#grocery-list").innerHTML = rows
            .map((r) => {
              const head =
                last !== r.aisle
                  ? `<h2 class="${includedAisles.has(r.aisle) ? "" : "screen-only"}">${esc(r.aisle)}</h2>`
                  : "";
              last = r.aisle;
              const key = esc(r.key);
              const skipped = excluded.has(r.key);
              const label = esc(r.label);
              const sources = r.sources
                .map(
                  (source) =>
                    `<li><strong>${esc(source.title)}</strong>${source.multiplier === "1" ? "" : " \u00b7 " + esc(source.multiplier) + "\u00d7"}<div>${source.lines.map(esc).join(" + ")}</div>${source.overlap ? `<div class="muted">${esc(source.overlap)}</div>` : ""}</li>`,
                )
                .join("");
              return (
                head +
                `<div class="grocery-item ${skipped ? "excluded" : ""}">
                <input aria-label="Include ${label}" data-item="${key}" type="checkbox" ${skipped ? "" : "checked"}>
                <span class="print-box">&#9633;</span>
                <details data-key="${key}" ${expanded.has(r.key) ? "open" : ""}>
                  <summary>${label}${r.pantry ? " <small>Pantry</small>" : ""}${r.storeHint ? ` <strong>Non-Aldi: ${esc(r.storeHint)}</strong>` : ""}</summary>
                  <div class="grocery-breakdown screen-only">
                    <ul>${sources}</ul>
                    ${r.notes.map((note) => `<p>${esc(note)}</p>`).join("")}
                  </div>
                </details>
              </div>`
              );
            })
            .join("");
          $<HTMLTextAreaElement>("#keep-text").value = keepText(rows, excluded);
          status("");
        } catch (e) {
          valid = false;
          $("#breakdown-hint").hidden = true;
          $("#grocery-list").innerHTML = "";
          $<HTMLTextAreaElement>("#keep-text").value = "";
          status((e as Error).message);
        }
      }
      $("#recipe-selection").addEventListener("change", (ev) => {
        const t = ev.target as HTMLInputElement;
        if (t.dataset.scale) {
          selected[t.dataset.scale] = t.value.replace("\u00bd", "1/2");
          t.closest("details")!.querySelector("summary")!.textContent =
            selected[t.dataset.scale] + "\u00d7 batch";
          draw();
        }
      });
      $("#grocery-list").addEventListener("change", (ev) => {
        const t = ev.target as HTMLInputElement;
        if (t.dataset.item) {
          if (t.checked) excluded.delete(t.dataset.item);
          else excluded.add(t.dataset.item);
          draw();
        }
      });
      $("#copy-keep").addEventListener("click", async () => {
        if (!valid) return;
        const text = keepText(rows, excluded);
        try {
          await navigator.clipboard.writeText(text);
          status(
            "Copied. Paste into a Google Keep checklist and check that each line becomes its own row.",
          );
        } catch {
          $<HTMLTextAreaElement>("#keep-text").focus();
          $<HTMLTextAreaElement>("#keep-text").select();
          status("Clipboard unavailable. Copy the selected plain text below.");
        }
      });
      $<HTMLDetailsElement>("#recipe-picker").open =
        Object.keys(selected).length === 0;
      drawSelection();
      draw();
      if (state.owner) mountAdmin(state, batches, draw, api);
      else
        document
          .querySelector(".shopping-hints")!
          .insertAdjacentHTML(
            "beforeend",
            '<a class="muted" href="/signin-with-chatgpt?return_to=%2Fgroceries" target="_top">Owner sign-in</a>',
          );
    } catch (e) {
      status((e as Error).message);
    }
  })();

if (location.pathname === "/pantry")
  void (async () => {
    try {
      const current = await api("/api/pantry");
      const identity = await api("/api/session");
      $("#pantry-current").innerHTML = current.items
        .map((x: string) => `<li>${esc(x)}</li>`)
        .join("");
      const split = (id: string) =>
        $<HTMLTextAreaElement>(id)
          .value.split(/[,\n]/)
          .map((x) => x.trim())
          .filter(Boolean);
      const button = $<HTMLButtonElement>("#pantry-save");
      const signIn = $("#pantry-signin");
      button.hidden = !identity.owner;
      signIn.hidden = identity.owner;
      function readChange() {
        const change = pantryChange.parse({
          baseRevision: current.revision,
          add: split("#pantry-add"),
          remove: split("#pantry-remove"),
        });
        return change;
      }
      signIn.addEventListener("click", (event) => {
        try {
          sessionStorage.setItem("pantry-draft", JSON.stringify(readChange()));
        } catch (e) {
          event.preventDefault();
          status((e as Error).message);
        }
      });
      button.addEventListener("click", async () => {
        button.disabled = true;
        try {
          const change = readChange();
          if (!change.add.length && !change.remove.length)
            throw Error("Enter an item to add or remove.");
          status("Saving pantry changes?");
          await api("/api/pantry", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Recipe-Action": "pantry",
            },
            body: JSON.stringify(change),
          });
          sessionStorage.removeItem("pantry-draft");
          location.assign("/pantry");
        } catch (e) {
          status((e as Error).message);
          button.disabled = false;
        }
      });
      const draft =
        pantryQuery(location.search) ??
        (sessionStorage.getItem("pantry-draft")
          ? pantryChange.parse(
              JSON.parse(sessionStorage.getItem("pantry-draft")!),
            )
          : null);
      if (draft) {
        $<HTMLTextAreaElement>("#pantry-add").value = draft.add.join("\n");
        $<HTMLTextAreaElement>("#pantry-remove").value =
          draft.remove.join("\n");
        if (draft.baseRevision !== current.revision)
          status(
            "The saved list has changed. Check your additions/removals, then save.",
          );
        history.replaceState(null, "", "/pantry");
      }
    } catch (e) {
      status((e as Error).message);
    }
  })();

document.querySelectorAll<HTMLImageElement>("img.photo").forEach((img) => {
  img.onerror = () => img.remove();
  if (img.complete && !img.naturalWidth) img.remove();
});

$<HTMLInputElement>("#check-backup")?.addEventListener("change", async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  try {
    const result = await api("/api/backup/validate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Recipe-Action": "validate",
      },
      body: await file.text(),
    });
    status(
      "Validated " +
        result.recipes +
        " recipes and " +
        result.revisions +
        " revisions. No data changed.",
    );
  } catch (e) {
    status((e as Error).message);
  }
});
