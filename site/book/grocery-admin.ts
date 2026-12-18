import { esc as e } from "./model.ts";
import { groceries, type Grocery, type Origin } from "./grocery.ts";
import {
  assign,
  pantryKey,
  pantryLabel,
  norm,
  resolver,
  type Product,
  type Catalog,
  type Conversion,
} from "./shopping.ts";
import { unitOptions, unitName } from "./measure.ts";
import type { State } from "./grocery-store.ts";
type Batch = Parameters<typeof groceries>[0];
type Version = { revision: number; at: string; action: string };
const words = (s: string) => [
  ...new Set(s.split(/\n|,/).map(norm).filter(Boolean)),
];
function button(action: string, label: string, primary = false) {
  return `<button type="button" data-op="${e(action)}" class="${primary ? "" : "secondary"}">${e(label)}</button>`;
}
const input = (label: string, key: string, value = "", attrs = "") =>
  `<label>${e(label)}<input name="${key}" value="${e(value)}" ${attrs}></label>`;
const check = (key: string, title: string, on = false) =>
  `<label><input type="checkbox" name="${key}" ${on ? "checked" : ""}> ${e(title)}</label>`;
const options = (values: string[], value: string) =>
  values
    .map((v) => `<option ${value === v ? "selected" : ""}>${e(v)}</option>`)
    .join("");
function conversionRow(x?: Conversion, part = false) {
  return `<div class="ga-rule" data-conversion>
 <div class="ga-grid">${input("Amount", "qty", x?.qty || "1", "required")}
 ${input("From unit", "from", x?.from || "", 'list="ga-units" required')}
 ${input("Equals", "toQty", x?.toQty || "1", "required")}
 ${part ? '<label>To unit<input name="to" value="each" readonly></label>' : input("To unit", "to", x?.to || "", 'list="ga-units" required')}</div>
 <div class="ga-bar">${check("approx", "Approximate", x?.approx)}${button("remove", "Remove")}</div></div>`;
}
function componentRow(x?: NonNullable<Product["parts"]>[number]) {
  return `<div class="ga-rule" data-part><div class="ga-grid">
 ${input("Component", "part", x?.name, "required")}
 ${input("Names, comma separated", "partNames", x?.aliases.join(", "), "required")}</div>
 <div data-yield>${x?.yield ? conversionRow(x.yield, true) : ""}</div>
 ${input("Optional ml per whole item", "metric", x?.metric)}
 <div class="ga-bar">${button("yield", "Set yield")}${button("remove", "Remove component")}</div></div>`;
}
export function mountAdmin(
  state: State,
  batches: () => Batch,
  draw: () => void,
  api: (path: string, opts?: RequestInit) => Promise<any>,
) {
  const root = document.querySelector<HTMLElement>("#admin-slot")!,
    shop = document.querySelector<HTMLElement>("#shopping-view")!;
  root.classList.add("ga");
  const tabs = ["Current list", "All ingredients", "Rules", "History"];
  let tab = 0,
    query = "",
    unknown = false,
    rows: Grocery[] = [],
    all: Batch = [],
    versions: Version[] = [],
    busy = false,
    editId = "",
    editing: Origin[] = [];
  const selected = new Set<number>();
  const find = <T extends HTMLElement = HTMLElement>(
    s: string,
    el: HTMLElement = root,
  ) => el.querySelector<T>(s)!;
  const list = <T extends HTMLElement = HTMLElement>(
    s: string,
    el: HTMLElement = root,
  ) => Array.from(el.querySelectorAll<T>(s));
  const value = (key: string, el: HTMLElement = root) =>
    find<HTMLInputElement>('[name="' + key + '"]', el).value.trim();
  const yes = (key: string, el: HTMLElement = root) =>
    find<HTMLInputElement>('[name="' + key + '"]', el).checked;
  const catalog = () => state.catalog;
  const product = (id: string, c = catalog()) =>
    c.products.find((x) => x.id === id);
  function put(c: Catalog, p: Product) {
    if (!product(p.id, c)) c.products.push(structuredClone(p));
    return product(p.id, c)!;
  }
  function close() {
    shop.hidden = false;
    root.innerHTML = button("open", "Admin Config");
    selected.clear();
  }
  close();
  function feedback(msg: string, undo = false) {
    const target = find("#ga-message");
    if (target) {
      target.innerHTML = e(msg) + (undo ? " " + button("undo", "Undo") : "");
      target.scrollIntoView({ block: "nearest" });
    } else window.alert(msg);
  }
  async function save(action: string, c?: Catalog, restore?: number) {
    if (busy) return;
    busy = true;
    root.inert = true;
    try {
      const updated = await api("/api/grocery-config", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Recipe-Action": "grocery",
        },
        body: JSON.stringify({
          action,
          catalog: c,
          restore,
          baseRevision: state.revision,
        }),
      });
      Object.assign(state, updated);
      draw();
      selected.clear();
      versions = [];
      await render();
      feedback(action, true);
    } finally {
      busy = false;
      root.inert = false;
    }
  }
  function toolbar() {
    return `<div class="ga-bar"><h2>Grocery admin</h2>${button("done", "Done editing")}</div>
 <div class="ga-tabs">${tabs.map((t, i) => button("tab:" + i, t, i === tab)).join("")}</div>
 <div id="ga-message" role="status"></div><div id="ga-body"></div>`;
  }
  async function render() {
    root.innerHTML = toolbar();
    const body = find("#ga-body");
    if (tab === 3) {
      versions = await api("/api/grocery-history");
      body.innerHTML =
        "<p>Restoring a revision replaces the grocery catalog and pantry together. Recipes are unchanged.</p>" +
        versions
          .map(
            (v, i) =>
              `<div class="ga-row"><div><strong>${e(v.action)}</strong><div class="muted">Revision ${v.revision} &middot; ${e(new Date(v.at).toLocaleString())}</div></div>${i ? button("restore:" + v.revision, "Restore") : "Current"}</div>`,
          )
          .join("");
      return;
    }
    if (tab === 2) {
      const sources = new Map(
        groceries(all, [], "shopping", undefined, catalog()).flatMap((r) =>
          r.origins.map((o) => [o.ref, o] as const),
        ),
      );
      const titles = {
        ignore: "Ignore during preparation",
        modifiers: "Modifiers before preparation words",
        purposes: "Ignore after 'for'",
        preserve: "Always preserve",
        conditional: "Preserve unless a product rule applies",
        ignoreForm: "Ignore in the form field",
      };
      body.innerHTML = `<form data-kind="rules"><h3>Preparation vocabulary</h3><p>Separate phrases with commas or new lines. Move a phrase between lists to change its behavior. Explicit ingredient mappings take priority.</p>
 ${Object.entries(catalog().rules)
   .map(
     ([key, items]) =>
       `<label>${titles[key as keyof typeof titles]}<textarea name="${key}" rows="4">${e(items.join(", "))}</textarea></label>`,
   )
   .join("")}
 <button>Save rules</button></form>
 <h3>Saved mappings</h3>${
   catalog()
     .mappings.map(
       (m, i) =>
         `<div class="ga-row"><span>${e(m.source)} ${e(m.form)} &rarr; ${e(product(m.target)?.name)}</span>${button("forget:" + i, "Remove")}</div>`,
     )
     .join("") || "<p>None yet.</p>"
 }
 <h3>Recipe exceptions</h3>${
   catalog()
     .overrides.map((m, i) => {
       const origin = sources.get(m.ref);
       return `<div class="ga-row"><span>${e(origin?.title || "Unavailable recipe")} &middot; ${e(origin?.line || m.ref)} &rarr; ${e(product(m.target)?.name)}</span>${button("reset:" + i, "Remove")}</div>`;
     })
     .join("") || "<p>None yet.</p>"
 }`;
      return;
    }
    rows = groceries(
      tab === 0 ? batches() : all,
      [],
      "shopping",
      undefined,
      catalog(),
    );
    if (tab === 1) {
      const byId = new Map<string, Grocery>();
      for (const r of rows) {
        const prior = byId.get(r.product.id);
        if (prior) prior.origins.push(...r.origins);
        else byId.set(r.product.id, r);
      }
      for (const p of catalog().products)
        if (!p.into && !byId.has(p.id))
          byId.set(p.id, {
            product: p,
            origins: [],
            label: p.name,
            key: p.id,
            aisle: p.aisle || "",
            storeHint: p.store,
            pantry: false,
            sources: [],
            notes: [],
          });
      rows = [...byId.values()].sort((a, b) =>
        a.product.name.localeCompare(b.product.name),
      );
    }
    body.innerHTML = `<div class="ga-bar"><input type="search" aria-label="Search ingredients" placeholder="Search ingredients" name="search" value="${e(query)}">${button("new", "New product")}</div>
 <div class="ga-bar ga-selectbar">${check("unknown", "Unconfigured only (" + rows.filter((r) => !product(r.product.id)).length + ")", unknown)}<div id="ga-select"></div></div>
 <p class="muted">${tab === 0 ? "Pantry items are included here. Select rows to combine them." : "All products, including ingredients outside your meal plan."}</p><div id="ga-rows"></div>`;
    renderRows();
  }
  function renderCount() {
    find("#ga-select").innerHTML =
      selected.size > 1
        ? button("combine", "Combine selected (" + selected.size + ")", true)
        : selected.size + " selected";
  }
  function renderRows() {
    renderCount();
    const c = catalog();
    find("#ga-rows").innerHTML =
      rows
        .map((r, i) => {
          const p = r.product,
            known = product(p.id);
          if (
            (unknown && known) ||
            !norm(
              [
                p.name,
                ...(p.aliases ?? []),
                ...r.origins.map((o) => o.source),
              ].join(" "),
            ).includes(norm(query))
          )
            return "";
          const stocked = c.pantry.includes(pantryKey(p.id));
          return `<div class="ga-row"><label><input type="checkbox" data-pickrow="${i}" ${selected.has(i) ? "checked" : ""}><span>${e(tab ? r.product.name : r.label)}<small>${known ? "" : "Unconfigured &middot; "}${r.origins.length} recipe lines${p.parent && c.pantry.includes(pantryKey(p.parent)) ? " &middot; Covered by pantry" : ""}</small></span></label>
 <div class="ga-actions">${button("pantry:" + i, stocked ? "Remove from Pantry" : "Add to Pantry")}${button("edit:" + i, "Edit")}</div></div>`;
        })
        .join("") ||
      "<p>No matches. Try All ingredients or change your search.</p>";
  }

  function form(kind: string, content: string, submit: string) {
    find("#ga-message").textContent = "";
    find("#ga-body").innerHTML =
      `<form data-kind="${kind}">${content}<div class="ga-bar"><button type="submit">${submit}</button>${button("cancel", "Cancel")}</div></form>`;
    find("#ga-body").scrollIntoView({ block: "start" });
  }
  function edit(r?: Grocery) {
    const p: Product = r?.product ?? { name: "", id: "" };
    editId = p.id;
    editing = r?.origins ?? [];
    form(
      "edit",
      `<h3>${r ? "Edit " + e(p.name) : "New product"}</h3>
 <p class="muted">Changes apply to all shopping lists. Recipe text stays the same.</p>
 <datalist id="ga-units">${options(unitOptions, "")}</datalist>
 <div class="ga-grid">${input("Shopping name", "name", p.name, 'required maxlength="200"')}${input("Aisle", "aisle", p.aisle)}${input("Preferred store", "store", p.store)}</div>
 <label>Aliases, one per line<textarea rows="3" name="aliases">${e(p.aliases?.join("\n"))}</textarea></label>
 <h3>Shopping units</h3>
 <div class="ga-grid"><label>Display<select name="mode">${options(["Automatic", "Choose unit", "Recipe measures"], p.unit ? "Choose unit" : p.plain ? "Recipe measures" : "Automatic")}</select></label>
 ${input("Preferred unit", "unit", p.unit, 'list="ga-units" placeholder="lb, cup, each..."')}
 ${input("Round up in steps of", "round", p.round, 'placeholder="1, 1/4, 0.1"')}</div>
 ${check("whole", "Round counts up to whole items", p.whole)}
 <p class="muted">Choose a unit such as lb for automatic conversions. Use each for a whole product. Edit component yields below for juice or other parts. Mass and volume need a product conversion between them. Unrelated units stay separate. Use fractions or decimals.</p>
 <div id="ga-conversions">${p.conversions?.map((x) => conversionRow(x)).join("") || ""}</div>
 ${button("conversion", "Add conversion")}
 <h3>Components and yields</h3>
 <p class="muted">Parts can share a whole item within one recipe. Define the amount each whole item provides. Use a product conversion above for products without parts.</p>
 <div id="ga-parts">${p.parts?.map((x) => componentRow(x)).join("") || ""}</div>
 ${button("component", "Add component")}
 ${
   editing.length
     ? `<h3>Recipe contributions</h3><p>Select individual lines to move them to another grocery product.</p>
 ${editing.map((o, i) => `<label class="ga-row"><input type="checkbox" data-origin="${i}"><span>${e(o.title)}<small>${e(o.line)}</small></span></label>`).join("")}
 ${button("split", "Separate selected lines")}`
     : ""
 }`,
      "Save product",
    );
  }
  function destination(split: boolean) {
    const values = catalog()
      .products.filter((p) => !p.into)
      .map((p) => p.name);
    const chosen = [...selected].map((i) => rows[i]);
    const lines = split ? editing : chosen.flatMap((r) => r.origins);
    form(
      split ? "split" : "combine",
      `<h3>${split ? "Separate ingredients" : "Combine ingredients"}</h3>
 <ul>${(split ? lines.map((o) => o.title + " - " + o.line) : chosen.map((r) => r.label)).map((l) => `<li>${e(l)}</li>`).join("")}</ul>
 <datalist id="ga-products">${options(values, "")}</datalist>
 ${input("Destination product (existing or new)", "destination", split ? "" : chosen[0].product.name, 'list="ga-products" required')}
 <fieldset><legend>Apply to</legend>
 <label><input type="radio" name="scope" value="global" ${split ? "" : "checked"}> ${split ? "Matching names and forms in all recipes" : "These products in all recipes"} including future recipes</label>
 <label><input type="radio" name="scope" value="lines" ${split ? "checked" : ""} ${!lines.length || (!split && chosen.some((r) => !r.origins.length)) ? "disabled" : ""}> Only the selected recipe lines</label></fieldset>
 <p class="muted">The destination keeps its own unit and conversions. Incompatible amounts remain separate. Global combinations move pantry membership to the destination.</p>`,
      split ? "Separate" : "Combine",
    );
  }
  function readConversion(el: HTMLElement): Conversion {
    const unit = (key: string) =>
      norm(value(key, el)) === norm(value("name"))
        ? "each"
        : unitName(value(key, el));
    return {
      qty: value("qty", el),
      from: unit("from"),
      toQty: value("toQty", el),
      to: unit("to"),
      approx: yes("approx", el),
    };
  }
  async function submit(kind: string) {
    const c = structuredClone(catalog());
    if (kind === "rules") {
      const used = new Set<string>();
      for (const key of Object.keys(c.rules) as (keyof Catalog["rules"])[]) {
        c.rules[key] = words(value(key));
        if (key !== "ignoreForm")
          for (const word of c.rules[key]) {
            if (used.has(word))
              throw Error("Move " + word + " to just one category.");
            used.add(word);
          }
      }
      return save("Updated preparation rules", c);
    }
    if (kind === "edit") {
      const name = value("name");
      if (!name) throw Error("Enter a product name.");
      if (!editId && product(norm(name), c))
        throw Error("This product exists. Edit it in All ingredients.");
      const old =
        product(editId, c) ??
        rows.find((r) => r.product.id === editId)?.product;
      const p = put(c, old ?? { name, id: norm(name) });
      const aliases = [
        ...new Set(value("aliases").split("\n").map(norm).filter(Boolean)),
      ];
      if (
        !p.mappedOnly &&
        norm(p.name) !== norm(name) &&
        !aliases.includes(norm(p.name))
      )
        aliases.push(norm(p.name));
      p.name = name;
      p.aliases = aliases.filter((a) => a !== norm(name));
      p.aisle = value("aisle") || undefined;
      p.store = value("store") || undefined;
      const mode = value("mode");
      if (mode === "Choose unit" && !value("unit"))
        throw Error("Choose a preferred unit.");
      p.unit =
        mode === "Choose unit"
          ? norm(value("unit")) === norm(name)
            ? "each"
            : unitName(value("unit"))
          : undefined;

      if (mode === "Recipe measures") p.plain = true;
      else delete p.plain;
      p.round =
        mode === "Choose unit" ? value("round") || undefined : undefined;
      p.whole = yes("whole");
      if (p.round && !p.unit) throw Error("Choose a unit for rounding.");
      p.conversions = list("#ga-conversions [data-conversion]").map(
        readConversion,
      );
      p.parts = list("[data-part]").map((el) => {
        const line = find("[data-conversion]", el);
        return {
          name: norm(value("part", el)),
          aliases: words(value("partNames", el)),
          metric: value("metric", el) || undefined,
          yield: line ? readConversion(line) : undefined,
        };
      });
      for (const key of c.pantry) {
        const [id, part] = JSON.parse(key);
        if (id === p.id && part && !p.parts.some((x) => x.name === part))
          throw Error(
            "Remove " +
              part +
              " from My Pantry before deleting or renaming this component.",
          );
      }
      if (p.parts.some((x) => !x.aliases.length))
        throw Error("Enter at least one name for every component.");

      return save("Saved " + name, c);
    }
    const global =
      find<HTMLInputElement>('input[name="scope"]:checked').value === "global";
    const split = kind === "split";
    const chosen = [...selected].map((i) => rows[i]);
    const name = value("destination");
    if (!name) throw Error("Enter a destination.");
    const match = resolver(c)(name);
    const existing = c.products.find(
      (p) => !p.into && norm(p.name) === norm(name),
    );
    const target =
      existing ??
      (match.known || product(match.p.id, c) || norm(name) !== match.p.id
        ? put(c, { id: crypto.randomUUID(), name, mappedOnly: true })
        : put(c, { id: match.p.id, name }));
    if (split && target.id === editId)
      throw Error("Choose a different product.");
    if (global) target.group = true;
    if (!split && global) {
      for (const row of chosen) {
        const p = put(c, row.product);
        if (p.id === target.id) continue;
        p.into = target.id;
        c.pantry = c.pantry.map((key) =>
          JSON.parse(key)[0] === p.id ? pantryKey(target.id) : key,
        );
      }
      c.pantry = [...new Set(c.pantry)];
    } else {
      for (const o of split ? editing : chosen.flatMap((r) => r.origins)) {
        if (!JSON.parse(o.ref)[1])
          throw Error("Reload to fetch the ingredient IDs.");
        assign(c, o.ref, o.source, o.form, target.id, global);
      }
    }
    return save(
      (split ? "Separated into " : "Combined into ") + target.name,
      c,
    );
  }
  root.addEventListener("input", (event) => {
    const t = event.target as HTMLInputElement;
    if (t.name === "search") {
      query = t.value;
      renderRows();
    }
    if (["unit", "round"].includes(t.name) && t.value)
      find<HTMLInputElement>('[name="mode"]').value = "Choose unit";
  });
  root.addEventListener("change", (event) => {
    const t = event.target as HTMLInputElement;
    if (t.name === "mode" && t.value !== "Choose unit") {
      find<HTMLInputElement>('[name="unit"]').value = "";
      find<HTMLInputElement>('[name="round"]').value = "";
    }
    if (t.name === "unknown") {
      unknown = t.checked;
      renderRows();
    }
    if (t.dataset.pickrow != null) {
      const i = Number(t.dataset.pickrow);
      if (t.checked) selected.add(i);
      else selected.delete(i);
      renderCount();
    }
  });
  root.addEventListener("submit", (event) => {
    event.preventDefault();
    submit((event.target as HTMLElement).dataset.kind!).catch((err) =>
      feedback(err.message),
    );
  });
  async function run(op: string, t: HTMLElement) {
    const [key, num] = op.split(":"),
      i = Number(num);
    if (key === "open") {
      shop.hidden = true;
      tab = 0;
      query = "";
      unknown = false;
      root.innerHTML =
        '<p role="status">Loading ingredients...</p>' + button("done", "Back");
      all = (await api("/api/grocery-inventory")).map((r: Batch[number]) => ({
        ...r,
        multiplier: "1",
      }));
      if (shop.hidden) await render();
      return;
    }
    if (key === "done") return close();
    if (key === "tab") {
      selected.clear();
      tab = i;
      query = "";
      unknown = false;
      return render();
    }
    if (key === "cancel") return render();
    if (key === "pantry") {
      const c = structuredClone(catalog()),
        p = put(c, rows[i].product);
      const k = pantryKey(p.id),
        remove = c.pantry.includes(k);
      c.pantry = remove ? c.pantry.filter((x) => x !== k) : [...c.pantry, k];
      return save(
        (remove ? "Removed from Pantry: " : "Added to Pantry: ") + p.name,
        c,
      );
    }
    if (key === "edit") return edit(rows[i]);
    if (key === "new") return edit();
    if (key === "combine") return destination(false);
    if (key === "split") {
      const checked = list<HTMLInputElement>("[data-origin]:checked");
      if (!checked.length) throw Error("Select at least one recipe line.");
      editing = checked.map((t) => editing[Number(t.dataset.origin)]);
      return destination(true);
    }
    if (key === "conversion")
      find("#ga-conversions").insertAdjacentHTML("beforeend", conversionRow());
    if (key === "component")
      find("#ga-parts").insertAdjacentHTML("beforeend", componentRow());
    if (key === "yield") {
      const box = find("[data-yield]", t.closest<HTMLElement>("[data-part]")!);
      if (!box.childElementCount)
        box.innerHTML = conversionRow(undefined, true);
    }
    if (key === "remove") t.closest(".ga-rule")!.remove();
    if (key === "forget" || key === "reset") {
      const c = structuredClone(catalog());
      (key === "forget" ? c.mappings : c.overrides).splice(i, 1);
      return save("Removed mapping", c);
    }
    if (key === "undo" || key === "restore") {
      const revision = key === "undo" ? state.revision - 1 : i;
      if (
        key === "restore" &&
        !confirm("Restore catalog and pantry to revision " + revision + "?")
      )
        return;
      return save("Restored revision " + revision, undefined, revision);
    }
  }
  root.addEventListener("click", (event) => {
    const t = (event.target as HTMLElement).closest<HTMLElement>("[data-op]");
    if (t && !busy) run(t.dataset.op!, t).catch((err) => feedback(err.message));
  });
}
