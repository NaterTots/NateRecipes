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
export function reduce([a, b]: Rat): Rat {
  const g = gcd(a, b);
  return [a / g, b / g];
}
export const add = (a: Rat, b: Rat) =>
  reduce([a[0] * b[1] + b[0] * a[1], a[1] * b[1]]);
export const mul = (a: Rat, b: Rat) => reduce([a[0] * b[0], a[1] * b[1]]);
export function fmt([a, b]: Rat) {
  return b === 1n ? String(a) : a > b ? `${a / b} ${a % b}/${b}` : `${a}/${b}`;
}
export const ceil = ([n, d]: Rat): Rat => [(n + d - 1n) / d, 1n];

import type { Conversion } from "./shopping.ts";
export const one: Rat = [1n, 1n];
export function fraction(s: string): Rat {
  const [n, d = "1"] = s.split("/");
  if (n.includes("."))
    return reduce([
      BigInt(n.replace(".", "")),
      10n ** BigInt(n.split(".")[1].length),
    ]);
  return reduce([BigInt(n), BigInt(d)]);
}
export const inverse = ([n, d]: Rat): Rat => [d, n];
const synonyms = new Map(
  Object.entries({
    teaspoon: "tsp",
    teaspoons: "tsp",
    tablespoon: "tbsp",
    tablespoons: "tbsp",
    cups: "cup",
    grams: "g",
    gram: "g",
    kilograms: "kg",
    kilogram: "kg",
    ounce: "oz",
    ounces: "oz",
    pounds: "lb",
    pound: "lb",
    lbs: "lb",
    milliliters: "ml",
    milliliter: "ml",
    liters: "l",
    liter: "l",
    cloves: "clove",
    cans: "can",
    bags: "bag",
    packages: "package",
    sticks: "stick",
    floz: "fl oz",
    "fluid ounces": "fl oz",
    quarts: "qt",
    quart: "qt",
    pint: "pt",
    pints: "pt",
    gallon: "gal",
    gallons: "gal",
    whole: "each",
  }),
);
export function unitName(s: string) {
  const u = s.trim().toLowerCase();
  return synonyms.get(u) ?? (u || "each");
}
const standard: [string, string, string][] = [
  ["cup", "48", "tsp"],
  ["tbsp", "3", "tsp"],
  ["fl oz", "6", "tsp"],
  ["pt", "96", "tsp"],
  ["qt", "192", "tsp"],
  ["gal", "768", "tsp"],
  ["l", "1000", "ml"],
  ["tsp", "4.92892159375", "ml"],
  ["kg", "1000", "g"],
  ["lb", "16", "oz"],
  ["lb", "453.59237", "g"],
  ["dozen", "12", "each"],
];
export const unitOptions = [
  ...new Set([
    ...standard.flatMap(([a, , b]) => [a, b]),
    "stick",
    "clove",
    "bag",
    "box",
    "package",
    "can",
    "bunch",
    "head",
    "piece",
  ]),
];
type Path = { factor: Rat; approx: boolean; steps: string[] };
export function converter(custom: Conversion[] = []) {
  const graph = new Map<string, Map<string, Path>>();
  function edge(
    a: string,
    b: string,
    factor: Rat,
    approx = false,
    steps: string[] = [],
  ) {
    if (!graph.has(a)) graph.set(a, new Map());
    graph.get(a)!.set(b, { factor, approx, steps });
  }
  function path(from: string, to: string) {
    const start = unitName(from),
      end = unitName(to);
    const paths = new Map<string, Path>([
      [start, { factor: one, approx: false, steps: [] }],
    ]);
    for (const [u, p] of paths) {
      if (u === end) return p;
      for (const [v, w] of graph.get(u) ?? [])
        if (!paths.has(v))
          paths.set(v, {
            factor: mul(p.factor, w.factor),
            approx: p.approx || w.approx,
            steps: [...p.steps, ...w.steps],
          });
    }
  }
  for (const [a, q, b] of standard) {
    const k = fraction(q);
    edge(a, b, k);
    edge(b, a, inverse(k));
  }
  for (const x of custom) {
    const a = unitName(x.from),
      b = unitName(x.to);
    const factor = mul(fraction(x.toQty), inverse(fraction(x.qty)));
    const existing = path(a, b);
    if (existing) {
      if (existing.factor[0] !== factor[0] || existing.factor[1] !== factor[1])
        throw Error("Conflicting conversion between " + a + " and " + b + ".");
      continue;
    }
    const note = [x.qty, a, x.approx ? "~" : "=", x.toQty, b].join(" ");
    edge(a, b, factor, x.approx, [note]);
    edge(b, a, inverse(factor), x.approx, [note]);
  }
  return path;
}
export const standardPath = converter();
export function roundUp(value: Rat, step: string) {
  const inc = fraction(step);
  return mul(ceil(mul(value, inverse(inc))), inc);
}
