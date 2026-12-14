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
// Normalize shopping identities conservatively: preparation is not a different product.
export function ingredientName(value: string) {
  const name = value.toLowerCase().trim().replace(/\s+/g, " ");
  const aliases: Record<string, string> = {
    "salted butter": "butter",
    "lemon juice": "lemon",
    "red onions": "onions",
    "white onions": "onions",
    "yellow onions": "onions",
    "sweet onions": "onions",
    onion: "onions",
    "yellow onion": "onions",
    "white onion": "onions",
    "red onion": "onions",
    "sweet onion": "onions",
    "parmesan cheese": "parmesan",
    "kosher salt": "salt",
    "table salt": "salt",
    "turmeric powder": "turmeric",
    "fresh cilantro": "cilantro",
    "cilantro (fresh)": "cilantro",
    "fresh basil": "basil",
    "red pepper flakes": "chili flakes",
  };
  return Object.hasOwn(aliases, name) ? aliases[name] : name;
}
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
export type Grocery = {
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
export function groceries(
  selected: { recipe: Recipe; multiplier: string }[],
  atHome: string[] = [],
  estimate = false,
): Grocery[] {
  const omitted = new Set(
    atHome.map((v) =>
      !estimate && v.toLowerCase().trim() === "lemon juice"
        ? "lemon juice"
        : ingredientName(v),
    ),
  );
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
    }
  >();
  for (const { recipe, multiplier } of selected) {
    const scale = rat(multiplier);
    if (scale[0] <= 0n || Number(scale[0]) / Number(scale[1]) > 100)
      throw Error("Multiplier must be positive and at most 100.");
    for (const group of recipe.ingredients)
      for (const i of group.items) {
        const source = i.canonical.toLowerCase().trim();
        const canonical =
          !estimate && source === "lemon juice"
            ? source
            : ingredientName(source);
        if (
          omitted.has(canonical) ||
          (canonical === "salt and pepper" &&
            omitted.has("salt") &&
            omitted.has("black pepper"))
        )
          continue;
        let form = i.form
          .toLowerCase()
          .trim()
          .replace(
            /^(fresh|freshly grated|grated|chopped|finely chopped|minced|diced|sliced|zested|juiced)$/,
            "",
          );
        const cookedRice =
          /\brice$/.test(canonical) &&
          (/^(cooked|steamed|boiled)$/.test(form) ||
            /^(cooked|steamed|boiled)$/.test(i.qualifier ?? ""));
        if (
          (estimate && cookedRice) ||
          (/\brice$/.test(canonical) && /^(raw|uncooked|dry)$/.test(form)) ||
          (canonical === "butter" && form === "salted") ||
          (canonical === "lemon" && /^(juice|fresh juice)$/.test(form))
        )
          form = "";
        const onionVariety =
          canonical === "onions"
            ? (source.match(/^(red|white|yellow|sweet) onions?$/)?.[1] ??
              "unspecified")
            : "";
        if (canonical === "onions") form = "";
        if(cookedRice&&!estimate)form="cooked";
        const key = JSON.stringify([
          canonical,
          form,
          i.packageSize || "",
          !!i.quantity,
          i.alternatives || [],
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
          };
          map.set(key, row);
        }
        const originalUnit = (i.unit ?? "").toLowerCase().trim();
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
          estimate &&
          canonical === "lemon" &&
          (source === "lemon juice" || /juice/.test(i.form))
        ) {
          if (unit === "tsp") {
            unit = "";
            conversion = [1n, 9n];
          } else if (unit === "floz") {
            unit = "";
            conversion = [2n, 3n];
          }
        }
        // Cooked rice yields approximately three times its dry volume/weight.
        if (estimate && cookedRice && ["tsp", "oz"].includes(unit))
          conversion = mul(conversion, [1n, 3n]);
        const amountKey = onionVariety ? unit + "|" + onionVariety : unit;
        if (i.quantity) {
          const q = mul(
              mul(factorRat(i.maxQuantity ?? i.quantity), scale),
              mul(factorRat(factor), conversion),
            ),
            m = mul(
              mul(factorRat(i.maxQuantity ?? i.quantity), scale),
              mul(factorRat(factor), conversion),
            );
          const a = row.amounts.get(amountKey);
          row.amounts.set(amountKey, {
            quantity: a ? add(a.quantity, q) : q,
            max: a ? add(a.max, m) : m,
            preferCup: !!a?.preferCup || normalized === "cup",
            approx:
              !!a?.approx ||
              (estimate &&
                ["g", "kg", "ml", "l"].includes(normalized) &&
                unit !== ""),
          });
        }
        if (i.qualifier) {
          const detail =
            canonical === "onions" ||
            (cookedRice && /^(cooked|steamed|boiled)$/.test(i.qualifier))
              ? ""
              : buyingDetails(i.qualifier);
          if (detail) row.extras.add(detail);
        }
        if (i.packageSize) row.extras.add(i.packageSize + " each");
        if (i.alternatives?.length)
          row.extras.add("or " + i.alternatives.join(" or "));
        if (!i.quantity)
          row.extras.add(
            /to taste/i.test(i.line) ? "to taste" : "amount unspecified",
          );
        if (i.storeHint && !/^aldi$/i.test(i.storeHint.trim()))
          row.hints.add(i.storeHint);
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
          // Buy whole lemons/cloves, rounding only after all recipe contributions are added.
          if (
            estimate &&
            ((r.canonical === "lemon" && unit === "") ||
              (r.canonical === "garlic" && unit === "clove"))
          ) {
            const ceil = (q: Rat): Rat => [(q[0] + q[1] - 1n) / q[1], 1n];
            a = {
              ...a,
              quantity: ceil(a.quantity),
              max: ceil(a.max),
              approx: false,
            };
          }
          return (
            amountLabel(unit, a, estimate && isMeat(r.canonical)) +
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
