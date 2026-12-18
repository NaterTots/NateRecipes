import {
  initial,
  pantryRef,
  pantryLabel,
  norm,
  schema,
  type Catalog,
} from "./shopping.ts";
import { converter, unitName } from "./measure.ts";
export type State = { revision: number; catalog: Catalog };
type Row = { revision: number; snapshot: string };
const decode = (r: Row): State => ({
  revision: r.revision,
  catalog: JSON.parse(r.snapshot),
});
export function checked(raw: unknown) {
  const c = schema.parse(raw);
  const ids = new Set(c.products.map((p) => p.id)),
    seen = new Map<string, string>();
  if (
    new Set(c.products.filter((p) => !p.into).map((p) => norm(p.name))).size !==
    c.products.filter((p) => !p.into).length
  )
    throw Error("That product name is already used.");
  if (ids.size !== c.products.length) throw Error("Duplicate product ID.");
  for (const p of c.products) {
    const chain = new Set([p.id]);
    let next = p.into;
    while (next) {
      if (chain.has(next) || !ids.has(next))
        throw Error("Circular or missing product link.");
      chain.add(next);
      next = c.products.find((x) => x.id === next)?.into;
    }
    const parts = new Set<string>();
    for (const [part, aliases] of [
      ["", [...(p.mappedOnly ? [] : [p.name]), ...(p.aliases ?? [])]],
      ...(p.parts ?? []).map((x) => [x.name, x.aliases]),
    ] as [string, string[]][]) {
      if (parts.has(part)) throw Error("Duplicate component.");
      parts.add(part);
      for (const alias of aliases) {
        const key = norm(alias),
          owner = JSON.stringify([p.id, part]);
        if (seen.has(key) && seen.get(key) !== owner)
          throw Error(
            alias +
              " is already assigned. Use Combine or remove that alias first.",
          );
        seen.set(key, owner);
      }
    }
    converter(p.conversions);
    for (const part of p.parts ?? []) {
      if (part.yield) {
        if (
          unitName(part.yield.to) !== "each" ||
          !converter([part.yield])(part.yield.from, "each")
        )
          throw Error("A yield must lead to a whole item.");
      }
    }
  }
  for (const m of [...c.overrides, ...c.mappings])
    if (!ids.has(m.target)) throw Error("Unknown product mapping.");
  for (const key of c.pantry) {
    const pair = JSON.parse(key);
    if (
      !Array.isArray(pair) ||
      pair.length !== 2 ||
      pair.some((v) => typeof v !== "string")
    )
      throw Error("Invalid pantry entry.");
  }
  if (new TextEncoder().encode(JSON.stringify(c)).length > 750000)
    throw Error("Catalog is too large.");
  return c;
}
export async function readCatalog(db: D1Database): Promise<State> {
  const row = await db
    .prepare(
      "SELECT revision,snapshot FROM groceryCatalog ORDER BY revision DESC LIMIT 1",
    )
    .first<Row>();
  if (row) return decode(row);
  // Import exactly once. Concurrent initial readers converge on the same revision.
  const prior = await db
    .prepare("SELECT revision,items FROM pantry ORDER BY revision DESC LIMIT 1")
    .first<{ revision: number; items: string }>();
  const revision = prior?.revision ?? 1;
  const catalog = structuredClone(initial);
  const items: string[] = JSON.parse(prior?.items ?? "[]");
  catalog.pantry = [...new Set(items.map((x) => pantryRef(catalog, x)))];
  checked(catalog);
  await db
    .prepare(
      "INSERT OR IGNORE INTO groceryCatalog(revision,at,action,snapshot) VALUES(?,?,?,?)",
    )
    .bind(
      revision,
      new Date().toISOString(),
      "Imported grocery rules and pantry",
      JSON.stringify(catalog),
    )
    .run();
  return { revision, catalog };
}
export function pantryView({ revision, catalog }: State) {
  return {
    revision,
    items: catalog.pantry.map((k) => pantryLabel(catalog, k)).sort(),
  };
}
export async function commit(
  db: D1Database,
  base: number,
  catalog: Catalog,
  action: string,
  requestId: string | null = null,
) {
  const valid = checked(catalog);
  const result = await db
    .prepare(
      "INSERT OR IGNORE INTO groceryCatalog(revision,at,action,snapshot,requestId) SELECT ?,?,?,?,? WHERE (SELECT MAX(revision) FROM groceryCatalog)=?",
    )
    .bind(
      base + 1,
      new Date().toISOString(),
      action.slice(0, 250),
      JSON.stringify(valid),
      requestId,
      base,
    )
    .run();
  return result.meta.changes ? { revision: base + 1, catalog: valid } : null;
}
export async function previous(db: D1Database, revision: number) {
  const row = await db
    .prepare("SELECT snapshot FROM groceryCatalog WHERE revision=?")
    .bind(revision)
    .first<Row>();
  return row ? (JSON.parse(row.snapshot) as Catalog) : null;
}
export async function history(db: D1Database) {
  return (
    await db
      .prepare(
        "SELECT revision,at,action FROM groceryCatalog ORDER BY revision DESC LIMIT 50",
      )
      .all()
  ).results;
}
