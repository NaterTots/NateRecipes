import { ingredientName, shoppingProduct } from "./shopping.ts";
import type { Recipe } from "./model.ts";
export type Rat = [bigint, bigint];
const gcd = (a: bigint, b: bigint): bigint => (b ? gcd(b, a % b) : a);
export function rat(s: string): Rat {
  if (!/^\d{1,6}(\/\d{1,6})?$/.test(s))
    throw Error(
      "Use a positive whole number or fraction, such as 1/2 (at most six digits per part).",
    );
  const [a, b = 1n] = s.split("/").map(BigInt);
  if (b === 0n) throw Error("Zero denominator");
  return reduce([a, b]);
}
function reduce([a, b]: Rat): Rat {
  const g = gcd(a, b);
  return [a / g, b / g];
}
export const add = (a: Rat, b: Rat) =>
  reduce([a[0] * b[1] + b[0] * a[1], a[1] * b[1]]);
export const mul = (a: Rat, b: Rat) => reduce([a[0] * b[0], a[1] * b[1]]);
export function fmt([a, b]: Rat) {
  return b === 1n ? String(a) : a > b ? `${a / b} ${a % b}/${b}` : `${a}/${b}`;
}
export { ingredientName } from "./shopping.ts";
const ceil = ([n, d]: Rat): Rat => [(n + d - 1n) / d, 1n];
const lemonNote =
  "Allow about 3 tbsp (45 ml) juice per lemon. Juice and zest can share lemons within a recipe.";
const zero: Rat = [0n, 1n];
const units: Record<string, [string, string]> = {
  tsp: ["tsp", "1"],
  tbsp: ["tsp", "3"],
  cup: ["tsp", "48"],
  oz: ["oz", "1"],
  lb: ["oz", "16"],
  g: ["oz", "100000/2834952"],
  kg: ["oz", "100000000/2834952"],
  ml: ["floz", "100000/2957353"],
  l: ["floz", "100000000/2957353"],
};
const unitNames: Record<string, string> = {
  each: "",
  cans: "can",
  packages: "package",
  bags: "bag",
  cloves: "clove",
  teaspoon: "tsp",
  teaspoons: "tsp",
  tablespoon: "tbsp",
  tablespoons: "tbsp",
  cups: "cup",
  grams: "g",
  gram: "g",
  kilograms: "kg",
  ounces: "oz",
  pounds: "lb",
  lbs: "lb",
  milliliters: "ml",
};
type Contribution = {
  title: string;
  multiplier: string;
  lines: string[];
  overlap?: string;
};
export type Grocery = {
  sources: Contribution[];
  notes: string[];
  key: string;
  label: string;
  aisle: string;
  pantry: boolean;
  storeHint?: string;
};
type Amount = { quantity: Rat; max: Rat; preferCup: boolean; approx: boolean };
const factorRat = (s: string): Rat => {
  const [a, b = "1"] = s.split("/");
  return [BigInt(a), BigInt(b)];
};
// Keep product choices, sizes and package information, not cooking instructions.
export function buyingDetails(value: string) {
  return value
    .split(/[;,]/)
    .map((x) => x.trim())
    .filter(
      (x) =>
        x &&
        !/equivalent|per batch|do not infer yield/i.test(x) &&
        !/^(?:(?:finely|roughly|thinly|freshly|coarsely)\s+)*(?:chopped|minced|grated|sliced|diced|zested|juiced|crushed|crumbled|softened|scrubbed|then halved|juice to taste|tough stems removed|freshly ground|to finish|divided|cut\b|ends? trimmed|stems? removed|trimmed|peeled|seeded|rinsed|drained|for serving|plus more|garnish|to taste)/i.test(
          x,
        ),
    )
    .join("; ");
}
function isMeat(name: string) {
  return (
    /\b(beef|chicken|turkey|pork|lamb|veal|venison|sausage|salmon|tuna|cod|shrimp|fish|steak|bacon)\b/.test(
      name,
    ) && !/\b(broth|stock|paste|sauce|seasoning|bouillon)\b/.test(name)
  );
}
function amountLabel(unit: string, a: Amount, meat: boolean) {
  let q = a.quantity,
    m = a.max,
    u = unit;
  if (u === "tsp") {
    if (a.preferCup || q[0] >= q[1] * 12n) {
      q = mul(q, [1n, 48n]);
      m = mul(m, [1n, 48n]);
      u = "cup";
    } else if (q[0] >= q[1] * 3n) {
      q = mul(q, [1n, 3n]);
      m = mul(m, [1n, 3n]);
      u = "tbsp";
    }
  }
  if (u === "oz" && meat) {
    const quarter = (r: Rat): Rat =>
      r[0] === 0n
        ? [0n, 1n]
        : reduce([
            BigInt(Math.max(1, Math.round(Number(r[0]) / Number(r[1]) / 4))),
            4n,
          ]);
    q = quarter(q);
    m = quarter(m);
    u = "lb";
  } else if (a.approx) {
    // Converted shopping quantities use whole ounces, with a half-ounce minimum.
    const rounded = (r: Rat): Rat =>
      r[0] === 0n
        ? [0n, 1n]
        : Number(r[0]) / Number(r[1]) < 0.5
          ? [1n, 2n]
          : [BigInt(Math.round(Number(r[0]) / Number(r[1]))), 1n];
    q = rounded(q);
    m = rounded(m);
  } else if (u === "oz" && q[0] >= q[1] * 16n) {
    q = mul(q, [1n, 16n]);
    m = mul(m, [1n, 16n]);
    u = "lb";
  }
  if (u === "floz") u = "fl oz";
  return `${fmt(q)}${fmt(q) !== fmt(m) ? "\u2013" + fmt(m) : ""}${u ? " " + u : ""}`;
}
// Work in teaspoons until the final display. Keep common cup fractions intact.
export function kitchenVolume(q: Rat) {
  const cups = mul(q, [1n, 48n]);
  if ([1n, 2n, 3n, 4n].includes(cups[1]))
    return fmt(cups) + (cups[0] > cups[1] ? " cups" : " cup");
  const tbsp = mul(q, [1n, 3n]);
  if (q[0] < 48n * q[1] && tbsp[0] >= tbsp[1] && [1n, 2n, 4n].includes(tbsp[1]))
    return fmt(tbsp) + " tbsp";
  const pieces: string[] = [];
  let [n, d] = q;
  for (const [size, label] of [
    [12n, "cup"],
    [3n, "tbsp"],
  ] as const) {
    const count =
      size === 12n && n >= 48n * d ? (n / (48n * d)) * 4n : n / (size * d);
    if (count) {
      const value =
        label === "cup" ? reduce([count, 4n]) : ([count, 1n] as Rat);
      pieces.push(
        fmt(value) + " " + label + (label === "cup" && count > 4n ? "s" : ""),
      );
      n -= count * size * d;
    }
  }
  if (n || !pieces.length) pieces.push(fmt(reduce([n, d])) + " tsp");
  return pieces.join(" + ");
}

function purchaseAmount(
  name: string,
  unit: string,
  q: Rat,
  notes: Set<string>,
) {
  if (name === "eggs" && !unit && q[0] > 0n && q[0] % (12n * q[1]) === 0n) {
    notes.add(fmt(q) + " eggs total");
    return fmt(mul(q, [1n, 12n])) + " dozen";
  }
  if (unit !== "tsp") return;
  const volume = kitchenVolume(q);
  if (name === "unsalted butter" || name === "salted butter") {
    const sticks = mul(q, [1n, 24n]);
    if (sticks[1] <= 4n) {
      notes.add(volume + " total at 1/2 cup per US stick");
      return fmt(sticks) + (sticks[0] > sticks[1] ? " sticks" : " stick");
    }
  }
  const grams =
    name === "all-purpose flour"
      ? 125n
      : name === "granulated sugar"
        ? 200n
        : 0n;
  if (grams && q[0] >= 48n * q[1]) {
    const pounds = mul(q, [grams * 100000n, 48n * 45359237n]);
    const tenths = ceil(mul(pounds, [10n, 1n]))[0];
    notes.add(
      volume + " total at about " + grams + " g per cup, rounded up to 0.1 lb",
    );
    return (
      "~" +
      String(tenths / 10n) +
      (tenths % 10n ? "." + (tenths % 10n) : "") +
      " lb"
    );
  }
  return volume;
}

export function groceries(
  selected: { recipe: Recipe; multiplier: string }[],
  atHome: string[] = [],
  mode: boolean | "shopping" = false,
  matchedPantry?: Set<string>,
): Grocery[] {
  const shopping = mode === "shopping";
  const estimate = mode === true;
  const omitted = new Set(atHome.map(ingredientName));
  const map = new Map<
    string,
    {
      canonical: string;
      form: string;
      amounts: Map<string, Amount>;
      extras: Set<string>;
      aisle: string;
      pantry: boolean;
      hints: Set<string>;
      sources: Contribution[];
      notes: Set<string>;
    }
  >();
  for (const { recipe, multiplier } of selected) {
    const scale = rat(multiplier);
    if (scale[0] <= 0n || Number(scale[0]) / Number(scale[1]) > 100)
      throw Error("Multiplier must be positive and at most 100.");
    // Pair components only within this recipe, across all of its ingredient groups.
    const contributions = new Map<string, Contribution>();
    const pairs = new Map<string, Map<string, Rat>>();
    for (const group of recipe.ingredients)
      for (const i of group.items) {
        const source = i.canonical.toLowerCase().trim();
        const {
          canonical,
          item,
          part,
          form: productForm,
        } = shoppingProduct(
          source,
          i.form,
          [i.line, i.qualifier, i.preparation].join(" "),
        );
        let form = productForm;
        const stocked = omitted.has(item)
          ? item
          : omitted.has(canonical)
            ? canonical
            : "";
        if (stocked) {
          matchedPantry?.add(stocked);
          continue;
        }
        if (
          canonical === "salt and pepper" &&
          omitted.has("salt") &&
          omitted.has("black pepper")
        ) {
          matchedPantry?.add("salt");
          matchedPantry?.add("black pepper");
          continue;
        }
        const cookedRice =
          /\brice$/.test(canonical) &&
          (/^(cooked|steamed|boiled)$/.test(form) ||
            /^(cooked|steamed|boiled)$/.test(i.qualifier ?? ""));
        if (
          (estimate && cookedRice) ||
          (/\brice$/.test(canonical) && /^(raw|uncooked|dry)$/.test(form))
        )
          form = "";
        const onionVariety =
          canonical === "onions"
            ? (source.match(/^(red|white|yellow|sweet) onions?$/)?.[1] ??
              "unspecified")
            : "";
        if (canonical === "onions") form = "";
        if (cookedRice && !estimate) form = "cooked";
        const alternatives = (i.alternatives ?? []).filter(
          (alt) =>
            !(
              canonical === "vanilla extract" && /^(vanilla )?paste$/i.test(alt)
            ),
        );
        const key = JSON.stringify([
          canonical,
          form,
          i.packageSize || "",
          !!i.quantity,
          alternatives,
        ]);
        let row = map.get(key);
        if (!row) {
          row = {
            canonical,
            form,
            amounts: new Map(),
            extras: new Set(),
            aisle: i.aisle,
            pantry: i.pantry,
            hints: new Set(),
            sources: [],
            notes: new Set(),
          };
          map.set(key, row);
        }
        if (shopping) {
          let contribution = contributions.get(key);
          if (!contribution) {
            contribution = {
              title: recipe.title,
              multiplier: fmt(scale),
              lines: [],
            };
            contributions.set(key, contribution);
            row.sources.push(contribution);
          }
          const amount = (value: string) => fmt(mul(factorRat(value), scale));
          const range =
            i.maxQuantity && i.quantity && i.maxQuantity !== i.quantity
              ? "\u2013" + amount(i.maxQuantity)
              : "";
          if (range)
            row.notes.add("The higher amount in each range is included.");
          const description =
            part && !source.includes(part)
              ? source + " (" + part + ")"
              : source;
          const unitLabel = i.unit === "each" ? "" : i.unit;
          contribution.lines.push(
            i.quantity
              ? [amount(i.quantity) + range, unitLabel, description]
                  .filter(Boolean)
                  .join(" ")
              : i.line,
          );
          if (part && canonical === "eggs")
            row.notes.add(
              "Within each recipe, add whole eggs to the larger count of whites or yolks.",
            );
        }
        let originalUnit = (i.unit ?? "").toLowerCase().trim();
        if (
          originalUnit.replace(/s$/, "") === canonical.replace(/s$/, "") ||
          (part && originalUnit.replace(/s$/, "") === part)
        )
          originalUnit = "";
        const normalized = Object.hasOwn(unitNames, originalUnit)
          ? unitNames[originalUnit]
          : originalUnit;
        let [unit, factor] = Object.hasOwn(units, normalized)
          ? units[normalized]
          : [normalized, "1"];
        if (!estimate && ["g", "kg", "ml", "l"].includes(normalized)) {
          unit = ["g", "kg"].includes(normalized) ? "g" : "ml";
          factor = ["kg", "l"].includes(normalized) ? "1000" : "1";
        }
        let conversion: Rat = [1n, 1n];
        // Shopping estimates: one clove = 1/2 tsp minced; one lemon = 3 tbsp juice.
        if (estimate && canonical === "garlic" && unit === "tsp") {
          unit = "clove";
          conversion = [2n, 1n];
        }
        if (
          (estimate || shopping) &&
          part === "juice" &&
          (unit === "tsp" || unit === "floz" || unit === "ml") &&
          canonical === "lemon"
        ) {
          conversion =
            unit === "tsp" ? [1n, 9n] : unit === "ml" ? [1n, 45n] : [2n, 3n];
          if (shopping) row.notes.add(lemonNote);
          unit = "";
        }
        // Cooked rice yields approximately three times its dry volume/weight.
        if (estimate && cookedRice && ["tsp", "oz"].includes(unit))
          conversion = mul(conversion, [1n, 3n]);
        const pair = part && unit === "";
        const suffix = onionVariety || (!pair && part);
        const amountKey = suffix ? unit + "|" + suffix : unit;
        if (i.quantity) {
          const q = mul(
            mul(factorRat(i.maxQuantity ?? i.quantity), scale),
            mul(factorRat(factor), conversion),
          );
          if (pair) {
            const parts = pairs.get(key) ?? new Map<string, Rat>();
            pairs.set(key, parts);
            parts.set(part, add(parts.get(part) ?? zero, q));
          } else {
            const a = row.amounts.get(amountKey);
            row.amounts.set(amountKey, {
              quantity: a ? add(a.quantity, q) : q,
              max: a ? add(a.max, q) : q,
              preferCup: !!a?.preferCup || normalized === "cup",
              approx:
                !!a?.approx ||
                (estimate &&
                  ["g", "kg", "ml", "l"].includes(normalized) &&
                  unit !== ""),
            });
          }
        }
        if (i.qualifier) {
          const detail =
            canonical === "onions" ||
            /^(room temperature|zest only|juice only|for slurry)$/i.test(
              i.qualifier,
            ) ||
            (cookedRice && /^(cooked|steamed|boiled)$/.test(i.qualifier))
              ? ""
              : buyingDetails(i.qualifier);
          if (detail) row.extras.add(detail);
        }
        if (i.packageSize) row.extras.add(i.packageSize + " each");
        if (alternatives.length)
          row.extras.add("or " + alternatives.join(" or "));
        if (!i.quantity)
          row.extras.add(
            /to taste/i.test(i.line) ? "to taste" : "amount unspecified",
          );
        if (i.storeHint && !/^aldi$/i.test(i.storeHint.trim()))
          row.hints.add(i.storeHint);
      }
    for (const [key, parts] of pairs) {
      const { amounts, canonical } = map.get(key)!;
      // Keep fruit counts for a single use distinct from measured juice on the exact list.
      const countKey =
        !shopping && !estimate && canonical !== "eggs" && parts.size === 1
          ? "|" + [...parts.keys()][0]
          : "";
      let needed = zero;
      for (const q of parts.values()) {
        if (q[0] * needed[1] > needed[0] * q[1]) needed = q;
      }
      if (shopping && parts.size > 1) {
        const count = ceil(needed);
        const noun = canonical === "eggs" ? "egg" : canonical;
        contributions.get(key)!.overlap =
          fmt(count) +
          " " +
          noun +
          (count[0] === 1n ? "" : "s") +
          " for these parts";
      }
      const quantity = add(
        amounts.get(countKey)?.quantity ?? zero,
        estimate || shopping ? ceil(needed) : needed,
      );
      amounts.set(countKey, {
        quantity,
        max: quantity,
        preferCup: false,
        approx: false,
      });
    }
  }
  return [...map]
    .map(([key, r]) => {
      const name = [
        r.canonical,
        r.form && r.form !== "raw" ? `(${r.form})` : "",
      ]
        .filter(Boolean)
        .join(" ");
      const quantity = [...r.amounts]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, a]) => {
          const [unit, variety] = key.split("|");
          if (!unit && (variety === "juice" || variety === "zest"))
            return variety + " of " + fmt(a.quantity);
          // Round remaining fractional whole items for purchase.
          if (
            (estimate || shopping) &&
            ((["lemon", "lime", "eggs"].includes(r.canonical) &&
              unit === "" &&
              !variety) ||
              (estimate && r.canonical === "garlic" && unit === "clove"))
          ) {
            a = {
              ...a,
              quantity: ceil(a.quantity),
              max: ceil(a.max),
              approx: false,
            };
          }
          const purchase =
            shopping && !variety && !r.form
              ? purchaseAmount(r.canonical, unit, a.quantity, r.notes)
              : undefined;
          const approximate =
            shopping &&
            r.canonical === "lemon" &&
            !unit &&
            !variety &&
            r.notes.has(lemonNote);
          return (
            (approximate ? "~" : "") +
            (purchase ??
              amountLabel(unit, a, estimate && isMeat(r.canonical))) +
            (variety ? " " + variety : "")
          );
        })
        .join(r.canonical === "onions" ? ", " : " + ");
      const details = [...r.extras].join("; ");
      const label =
        name +
        (quantity ? (r.canonical === "onions" ? " - " : ", ") + quantity : "") +
        (details ? (quantity ? " \u2014 " : ", ") + details : "");
      return {
        key,
        sources: r.sources,
        notes: [...r.notes],
        label,
        aisle: r.canonical === "water" ? "Pantry" : r.aisle,
        pantry: r.pantry || r.canonical === "water",
        storeHint: [...r.hints].join("; ") || undefined,
      };
    })
    .sort(
      (a, b) =>
        a.aisle.localeCompare(b.aisle) || a.label.localeCompare(b.label),
    );
}
export const keepText = (rows: Grocery[], excluded: Set<string>) =>
  rows
    .filter((r) => !excluded.has(r.key))
    .map((r) =>
      (r.label + (r.storeHint ? " — " + r.storeHint : ""))
        .replace(/[\r\n]+/g, " ")
        .trim(),
    )
    .join("\n");
