import seed from "./grocery-seed.json" with { type: "json" };
import { z } from "zod/v4";
const name = z.string().trim().min(1).max(240);
const measure = name.max(80).regex(/^[^|\r\n]+$/);
const names = z.array(name).max(500);
const amount = z
  .string()
  .regex(/^(?:\d{1,7}(?:\/[1-9]\d{0,7}|\.\d{1,7})?)$/)
  .refine((s) => Number(s.split("/")[0]) > 0);
const conversion = z.strictObject({
  qty: amount,
  from: measure,
  toQty: amount,
  to: measure,
  approx: z.boolean(),
});
const component = z.strictObject({
  name,
  aliases: names,
  metric: amount.optional(),
  yield: conversion.optional(),
});
const product = z.strictObject({
  id: name,
  name,
  plain: z.boolean().optional(),
  mappedOnly: z.boolean().optional(),
  quarterPound: z.boolean().optional(),
  into: name.optional(),
  aliases: names.optional(),
  parent: name.optional(),
  matches: z.array(z.tuple([name, name])).optional(),
  aisle: name.optional(),
  store: name.optional(),
  staple: z.boolean().optional(),
  varieties: names.optional(),
  choices: names.optional(),
  covered: names.optional(),
  sizes: names.optional(),
  parts: z.array(component).max(24).optional(),
  whole: z.boolean().optional(),
  auto: z.enum(["weight", "dozen", "stick"]).optional(),
  unit: measure.optional(),
  round: amount.optional(),
  conversions: z.array(conversion).max(50).optional(),
  estimateUnit: name.optional(),
  cookedRatio: amount.optional(),
  group: z.boolean().optional(),
});
const mapping = z.strictObject({
  source: name,
  form: z.string().max(200),
  target: name,
});
export const schema = z.strictObject({
  products: z.array(product).max(4000),
  rules: z.strictObject({
    ignore: names,
    modifiers: names,
    purposes: names,
    preserve: names,
    conditional: names,
    ignoreForm: names,
  }),
  overrides: z
    .array(
      z.strictObject({
        ref: z.string().min(1).max(600),
        target: name,
        source: name,
        form: z.string().max(200),
      }),
    )
    .max(10000),
  mappings: z.array(mapping).max(5000),
  pantry: z.array(z.string().min(1).max(500)).max(300),
});
export type Catalog = z.infer<typeof schema>;
export type Product = z.infer<typeof product>;
export type Conversion = z.infer<typeof conversion>;
export const initial: Catalog = schema.parse(seed);
export const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
export const lineRef = (recipe: string, id: string) =>
  JSON.stringify([recipe, id]);
export const pantryKey = (id: string, part = "") => JSON.stringify([id, part]);
export function pantryLabel(c: Catalog, key: string) {
  const [id, part] = JSON.parse(key);
  const p = c.products.find((x) => x.id === id);
  return (
    p?.parts?.find((x) => x.name === part)?.aliases[0] ||
    [p?.name || id, part].filter(Boolean).join(" ")
  );
}
function strip(value: string, c: Catalog) {
  const { ignore, modifiers, purposes, preserve } = c.rules;
  let s = norm(value);
  for (const purpose of purposes)
    for (const prefix of [" for ", " for the "])
      if (s.endsWith(prefix + purpose))
        s = s.slice(0, -(prefix + purpose).length);
  for (const word of ignore)
    for (const prefix of [", ", " at "])
      if (s.endsWith(prefix + word)) s = s.slice(0, -(prefix + word).length);
  while (s) {
    if (preserve.some((w) => s === w || s.startsWith(w + " "))) break;
    let t = s;
    while (true) {
      const mod = modifiers.find((w) => t.startsWith(w + " "));
      if (!mod) break;
      t = t.slice(mod.length + 1);
    }
    const word = ignore.find((w) => t === w || t.startsWith(w + " "));
    if (!word) break;
    s = t.slice(word.length).trim();
  }
  return s;
}
type Hit = { p: Product; part: string };
export function resolver(c: Catalog) {
  const byId = new Map(c.products.map((p) => [p.id, p]));
  const exact = new Map<string, Hit>(),
    forms = new Map<string, Product>();
  const overrides = new Map(c.overrides.map((o) => [o.ref, o]));
  const mappings = new Map(
    c.mappings.map((m) => [JSON.stringify([m.source, m.form]), m.target]),
  );
  const sized = c.products.filter((p) => p.sizes?.length || p.parts?.length);
  for (const p of c.products) {
    for (const a of [...(p.mappedOnly ? [] : [p.name]), ...(p.aliases ?? [])])
      exact.set(norm(a), { p, part: "" });
    for (const pair of p.matches ?? []) forms.set(JSON.stringify(pair), p);
    for (const part of p.parts ?? [])
      for (const a of part.aliases) exact.set(norm(a), { p, part: part.name });
  }
  function lookup(s: string): Hit | undefined {
    const direct = exact.get(s);
    if (direct) return direct;
    for (const p of sized) {
      let t = s;
      const leading = p.parts?.find((x) => t.startsWith(x.name + " of "));
      if (leading)
        t = t.slice(leading.name.length + 4).replace(/^(?:\d+|a) /, "");
      while (true) {
        const size = p.sizes?.find((w) => t.startsWith(w + " "));
        if (!size) break;
        t = t.slice(size.length + 1);
      }
      const hit = exact.get(t);
      if (hit?.p === p) return { p, part: leading?.name || hit.part };
    }
  }
  return (value: string, rawForm = "", detail = "", ref = "") => {
    const source = norm(value),
      original = norm(rawForm);
    const override = overrides.get(ref);
    const fixed =
      override && override.source === source && override.form === original
        ? override.target
        : mappings.get(JSON.stringify([source, original]));
    function final(p: Product) {
      while (p.into && byId.has(p.into)) p = byId.get(p.into)!;
      return p;
    }
    const target = fixed && byId.get(fixed);
    if (target) return { p: final(target), part: "", form: "", known: true };
    const clean = strip(source, c) || source;
    let form = strip(original, c);
    if (c.rules.ignoreForm.includes(form)) form = "";
    const typed =
      forms.get(JSON.stringify([source, original])) ??
      forms.get(JSON.stringify([clean, form]));
    let { p, part } = typed
      ? { p: typed, part: "" }
      : (lookup(source) ??
        lookup(clean) ?? {
          p: { id: clean, name: clean } as Product,
          part: "",
        });
    if (typed || p.sizes?.includes(form) || p.varieties) form = "";
    const explicit = p.parts?.find((x) =>
      [x.name, x.name + "s", "fresh " + x.name].includes(form),
    );
    if (explicit) {
      part = explicit.name;
      form = "";
    }
    if (!part) {
      const clues = p.parts?.filter((x) =>
        [x.name + " only", x.name + " of "].some((w) =>
          norm(detail).includes(w),
        ),
      );
      if (
        clues?.length === 1 &&
        !p.parts?.some((x) => x !== clues[0] && norm(detail).includes(x.name))
      )
        part = clues[0].name;
    }
    if (form) {
      const id = p.id + " (" + form + ")";
      p = byId.get(id) ?? {
        id,
        name: p.name + " (" + form + ")",
        parent: p.id,
      };
    }
    if (p.into) {
      p = final(p);
      if (!p.parts?.some((x) => x.name === part)) part = "";
      form = "";
    }
    return { p, part, form, known: byId.has(p.id) };
  };
}
export function ingredientName(value: string) {
  const { p, part } = resolveDefault(value);
  return pantryLabel(initial, pantryKey(p.id, part));
}
const resolveDefault = resolver(initial);
export function pantryRef(c: Catalog, value: string) {
  const selected = c.products.find(
    (x) => !x.into && x.mappedOnly && norm(x.name) === norm(value),
  );
  if (selected) return pantryKey(selected.id);
  const { p, part } = resolver(c)(value);
  return pantryKey(p.id, part);
}
export function assign(
  c: Catalog,
  ref: string,
  source: string,
  form: string,
  target: string,
  global: boolean,
) {
  c.overrides = c.overrides.filter((o) => o.ref !== ref);
  if (!global)
    c.overrides.push({ ref, target, source: norm(source), form: norm(form) });
  else {
    source = norm(source);
    form = norm(form);
    c.mappings = c.mappings.filter(
      (m) => m.source !== source || m.form !== form,
    );
    c.mappings.push({ source, form, target });
  }
}
