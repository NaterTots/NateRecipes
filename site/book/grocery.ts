import {
  initial,
  resolver,
  lineRef,
  pantryKey,
  pantryLabel,
  type Product,
  type Catalog,
} from "./shopping.ts";
import {
  ceil,
  add,
  mul,
  rat,
  fmt,
  reduce,
  converter,
  fraction,
  roundUp,
  unitName,
  standardPath,
  type Rat,
} from "./measure.ts";
export { add, mul, rat, fmt, type Rat } from "./measure.ts";
export { ingredientName } from "./shopping.ts";
import type { Recipe } from "./model.ts";
const zero: Rat = [0n, 1n];
export type Origin = {
  ref: string;
  source: string;
  form: string;
  line: string;
  title: string;
  part: string;
};
type Contribution = {
  title: string;
  multiplier: string;
  lines: string[];
  overlap?: string;
};
export type Grocery = {
  product: Product;
  origins: Origin[];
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

function purchaseAmount(p: Product, unit: string, q: Rat, notes: Set<string>) {
  if (p.plain) return unit === "tsp" ? kitchenVolume(q) : undefined;
  if (p.auto === "dozen" && !unit && q[0] > 0n && q[0] % (12n * q[1]) === 0n) {
    notes.add(fmt(q) + " " + p.name + " total");
    return fmt(mul(q, [1n, 12n])) + " dozen";
  }
  if (unit !== "tsp") return;
  const volume = kitchenVolume(q);
  const target = p.auto === "weight" ? "lb" : p.auto === "stick" ? "stick" : "";
  const route = target && converter(p.conversions)(unit, target);
  if (!route) return volume;
  const value = mul(q, route.factor);
  if (
    (target === "stick" && value[1] > 4n) ||
    (target === "lb" && q[0] < 48n * q[1])
  )
    return volume;
  notes.add(
    volume +
      " total. " +
      route.steps.join(", ") +
      (target === "lb" ? ", rounded up to 0.1 lb" : ""),
  );
  const prefix = route.approx ? "~" : "";
  if (target === "stick")
    return prefix + fmt(value) + (value[0] > value[1] ? " sticks" : " stick");
  return (
    prefix +
    Number(roundUp(value, "0.1")[0]) / Number(roundUp(value, "0.1")[1]) +
    " lb"
  );
}

export function groceries(
  selected: { id?: string; recipe: Recipe; multiplier: string }[],
  atHome: string[] = [],
  mode: boolean | "shopping" = false,
  matchedPantry?: Set<string>,
  catalog: Catalog = initial,
): Grocery[] {
  const shopping = mode === "shopping";
  const estimate = mode === true;
  const resolve = resolver(catalog);
  const omitted = new Set(
    atHome.map((v) => {
      if (catalog.pantry.includes(v)) return v;
      const { p, part } = resolve(v);
      return pantryKey(p.id, part);
    }),
  );
  const map = new Map<
    string,
    {
      canonical: string;
      amounts: Map<string, Amount>;
      extras: Set<string>;
      aisle: string;
      pantry: boolean;
      hints: Set<string>;
      componentEstimate: boolean;
      approxUnits: Set<string>;
      product: Product;
      origins: Origin[];
      sources: Contribution[];
      notes: Set<string>;
    }
  >();
  for (const { id, recipe, multiplier } of selected) {
    const scale = rat(multiplier);
    if (scale[0] <= 0n || Number(scale[0]) / Number(scale[1]) > 100)
      throw Error("Multiplier must be positive and at most 100.");
    // Pair components only within this recipe, across all of its ingredient groups.
    const contributions = new Map<string, Contribution>();
    const pairs = new Map<string, Map<string, Rat>>();
    for (const group of recipe.ingredients)
      for (const i of group.items) {
        const source = i.canonical.toLowerCase().trim();
        const ref = lineRef(id || recipe.title, i.id || "");
        const { p, part } = resolve(
          source,
          i.form,
          [i.line, i.qualifier, i.preparation].join(" "),
          ref,
        );
        const canonical = p.name;
        const covered = [
          pantryKey(p.id, part),
          pantryKey(p.id),
          ...(p.parent ? [pantryKey(p.parent)] : []),
        ].find((k) => omitted.has(k));
        if (covered) {
          matchedPantry?.add(pantryLabel(catalog, covered));
          continue;
        }
        if (
          p.covered?.length &&
          p.covered.every((v) => omitted.has(pantryKey(v)))
        ) {
          p.covered.forEach((v) =>
            matchedPantry?.add(pantryLabel(catalog, pantryKey(v))),
          );
          continue;
        }
        const preparedYield =
          p.cookedRatio &&
          (/^(cooked|steamed|boiled)$/.test(i.form) ||
            /^(cooked|steamed|boiled)$/.test(i.qualifier ?? ""));
        const variety = p.varieties
          ? p.varieties.find((v) => source.startsWith(v + " ")) || "unspecified"
          : "";
        const alternatives = (i.alternatives ?? []).filter(
          (alt) => !p.choices?.includes(alt.toLowerCase()),
        );
        const key = JSON.stringify([
          p.id,
          "",
          p.group ? "" : i.packageSize || "",
          p.group || !!i.quantity,
          p.group ? [] : alternatives,
        ]);
        let row = map.get(key);
        if (!row) {
          row = {
            canonical,
            product: p,
            origins: [],
            amounts: new Map(),
            extras: new Set(),
            aisle: p.aisle || i.aisle,
            pantry: i.pantry,
            hints: new Set(),
            componentEstimate: false,
            approxUnits: new Set(),
            sources: [],
            notes: new Set(),
          };
          map.set(key, row);
        }
        row.origins.push({
          ref,
          source,
          form: i.form,
          line: i.line,
          title: recipe.title,
          part,
        });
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
          if (part && p.auto === "dozen")
            row.notes.add("Parts share whole items within this recipe only.");
        }
        let originalUnit = (i.unit ?? "").toLowerCase().trim();
        if (
          [p.id, p.name, ...(p.aliases ?? [])].some(
            (n) =>
              originalUnit.replace(/s$/, "") ===
              n.toLowerCase().replace(/s$/, ""),
          ) ||
          (part && originalUnit.replace(/s$/, "") === part)
        )
          originalUnit = "";
        const normalized = unitName(originalUnit);
        let unit = ["quart", "pint", "whole"].includes(originalUnit)
          ? originalUnit
          : normalized === "each"
            ? ""
            : normalized;
        let conversion: Rat = [1n, 1n];
        const component = p.parts?.find((v) => v.name === part);
        const yieldRule =
          component?.metric && ["ml", "l"].includes(unit)
            ? {
                qty: component.metric,
                from: "ml",
                toQty: "1",
                to: "each",
                approx: true,
              }
            : component?.yield;
        const destination = shopping
          ? p.unit
          : estimate
            ? p.estimateUnit
            : undefined;
        if (
          (shopping || estimate) &&
          yieldRule &&
          unit &&
          standardPath(unit, yieldRule.from)
        ) {
          const ratio = converter([yieldRule])(unit, "each")!;
          conversion = ratio.factor;
          unit = "";
          if (shopping) {
            row.notes.add(
              ratio.steps.join(", ") +
                " for " +
                part +
                ". Parts can share one item within a recipe.",
            );
            row.componentEstimate ||= ratio.approx;
          }
        } else if (destination && !part && !(p.parts?.length && !unit)) {
          const route = converter(p.conversions)(unit, destination);
          if (route) {
            conversion = route.factor;
            unit =
              unitName(destination) === "each" ? "" : unitName(destination);
            route.steps.forEach((step) => row.notes.add(step));
            if (route.approx) row.approxUnits.add(unit);
          } else
            row.notes.add(
              "No conversion from " +
                normalized +
                " to " +
                destination +
                ". Kept separately.",
            );
        } else {
          const base = {
            cup: "tsp",
            tbsp: "tsp",
            lb: "oz",
            kg: estimate ? "oz" : "g",
            g: estimate ? "oz" : "g",
            l: estimate ? "fl oz" : "ml",
            ml: estimate ? "fl oz" : "ml",
          } as Record<string, string>;
          if (Object.hasOwn(base, unit)) {
            const target = base[unit];
            conversion = standardPath(unit, target)!.factor;
            unit = target;
          }
        }
        if (estimate && preparedYield && ["tsp", "oz"].includes(unit))
          conversion = mul(conversion, [1n, BigInt(p.cookedRatio!)]);
        const pair = part && unit === "";
        const suffix = variety || (!pair && part);
        const amountKey = suffix ? unit + "|" + suffix : unit;
        if (i.quantity) {
          const q = mul(
            mul(factorRat(i.maxQuantity ?? i.quantity), scale),
            conversion,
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
            p.varieties ||
            /^(room temperature|zest only|juice only|for slurry)$/i.test(
              i.qualifier,
            ) ||
            (preparedYield && /^(cooked|steamed|boiled)$/.test(i.qualifier))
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
      const { amounts, canonical, product } = map.get(key)!;
      // Keep fruit counts for a single use distinct from measured juice on the exact list.
      const countKey =
        !shopping && !estimate && product.auto !== "dozen" && parts.size === 1
          ? "|" + [...parts.keys()][0]
          : "";
      let needed = zero;
      for (const q of parts.values()) {
        if (q[0] * needed[1] > needed[0] * q[1]) needed = q;
      }
      if (shopping && parts.size > 1) {
        const count = ceil(needed);
        const noun =
          product.aliases?.find((a) => a + "s" === canonical) ?? canonical;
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
      const name = r.canonical;
      const quantity = [...r.amounts]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, a]) => {
          let [unit, variety] = key.split("|");
          if (!unit && r.product.parts?.some((x) => x.name === variety))
            return variety + " of " + fmt(a.quantity);
          // Round remaining fractional whole items for purchase.
          if (
            (estimate || shopping) &&
            ((r.product.whole && unit === "" && !variety) ||
              (estimate && unit === r.product.estimateUnit))
          ) {
            a = {
              ...a,
              quantity: ceil(a.quantity),
              max: ceil(a.max),
              approx: false,
            };
          }
          const preferred = shopping && r.product.unit;
          if (preferred && !unit && r.product.parts?.length && !variety) {
            const route = converter(r.product.conversions)("each", preferred);
            if (route) {
              unit = preferred === "each" ? "" : preferred;
              a = {
                ...a,
                quantity: mul(a.quantity, route.factor),
                max: mul(a.max, route.factor),
              };
              route.steps.forEach((step) => r.notes.add(step));
              if (route.approx || r.componentEstimate) r.approxUnits.add(unit);
            } else
              r.notes.add(
                "No conversion from each to " +
                  preferred +
                  ". Kept separately.",
              );
          }
          const converted = preferred && unitName(unit) === preferred;
          if (converted && r.product.round) {
            const rounded = roundUp(a.quantity, r.product.round);
            if (fmt(rounded) !== fmt(a.quantity))
              r.notes.add(
                "Rounded up to multiples of " +
                  r.product.round +
                  " " +
                  preferred,
              );
            a = { ...a, quantity: rounded, max: rounded };
          }
          const decimal = converted && a.quantity[1] > 16n;
          const display =
            converted && r.product.round?.includes(".")
              ? (Number(a.quantity[0]) / Number(a.quantity[1])).toFixed(
                  r.product.round.split(".")[1].length,
                )
              : decimal
                ? Number(
                    (Number(a.quantity[0]) / Number(a.quantity[1])).toPrecision(
                      4,
                    ),
                  ).toString()
                : fmt(a.quantity);
          const purchase = converted
            ? display + (unit ? " " + unit : "")
            : shopping && !variety && !preferred && !r.product.parent
              ? purchaseAmount(r.product, unit, a.quantity, r.notes)
              : undefined;
          const approximate =
            decimal ||
            r.approxUnits.has(unit) ||
            (!unit && r.componentEstimate);
          return (
            (approximate ? "~" : "") +
            (purchase ??
              amountLabel(unit, a, estimate && !!r.product.quarterPound)) +
            (variety ? " " + variety : "")
          );
        })
        .join(r.product.varieties ? ", " : " + ");
      const details = [...r.extras].join("; ");
      const label =
        name +
        (quantity ? (r.product.varieties ? " - " : ", ") + quantity : "") +
        (details ? (quantity ? " \u2014 " : ", ") + details : "");
      return {
        key,
        product: r.product,
        origins: r.origins,
        sources: r.sources,
        notes: [...r.notes],
        label,
        aisle: r.aisle,
        pantry: r.pantry || !!r.product.staple,
        storeHint: r.product.store || [...r.hints].join("; ") || undefined,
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
