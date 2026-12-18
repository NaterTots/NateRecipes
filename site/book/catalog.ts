import type { Recipe } from "../app/mcp/domain.ts";
import type { RecordRecipe } from "./model.ts";

export function slug(r: Recipe) {
  if (r.slug && r.slug !== r.id) return r.slug;
  const stem = titleSlug(r.title);
  return stem && stem === r.id ? stem : (stem || "recipe") + "-" + r.id;
}
function titleSlug(title: string) {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 64)
    .replace(/^-|-$/g, "");
}
export function previousSlug(r: Recipe) {
  if (r.slug && r.slug !== r.id) return r.slug;
  return (titleSlug(r.title) || "recipe") + "-" + r.id;
}
export const link = (r: Recipe) => "/recipes/" + encodeURIComponent(slug(r));
type Item = Recipe["ingredientGroups"][number]["ingredients"][number];
export function product(i: Item) {
  const name =
    i.canonicalName?.trim() ||
    i.line
      .trim()
      .replace(/^[\d\s.½¼¾⅓⅔⅛⅜⅝⅞/–—-]+(?:to\s+[\d./]+)?\s*/i, "")
      .replace(
        /^(?:\(?\d+\s*[- ]?(?:oz|ounce[s]?|ml|g|lb)\)?\s+)?(?:cans?|packages?|bags?|cups?|tsp|tbsp|teaspoons?|tablespoons?|g|kg|oz|lb|ml|cloves?)\b\.?\s*(?:of\s+)?/i,
        "",
      )
      .replace(/^\([\d./– -]+\s*(?:oz|ounces?|lb|ml|g)\)\s*/i, "")
      .replace(/,.*$|\s+to taste$/i, "")
      .trim() ||
    i.line;
  return {
    canonical: name.toLowerCase(),
    form: i.form?.trim().toLowerCase() || "",
  };
}
export function indexStatement(
  db: D1Database,
  r: Recipe,
  seq: number,
  hash: string,
) {
  const items = r.ingredientGroups.flatMap((g) => g.ingredients.map(product));
  return db
    .prepare(
      "INSERT OR IGNORE INTO products(seq,canonical,form) SELECT ?,json_extract(value,'$.canonical'),json_extract(value,'$.form') FROM json_each(?) WHERE EXISTS(SELECT 1 FROM revisions WHERE seq=? AND hash=?)",
    )
    .bind(seq, JSON.stringify(items), seq, hash);
}
const number = (v: { numerator: number; denominator: number } | null) =>
  v
    ? v.denominator === 1
      ? String(v.numerator)
      : v.numerator + "/" + v.denominator
    : undefined;
export function display(r: Recipe, origin: string): RecordRecipe {
  return {
    id: r.id,
    revision: r.revision,
    url: origin + link(r),
    notes: r.notes
      .slice()
      .reverse()
      .map((n) => ({
        id: n.id,
        text: n.text,
        type: n.type,
        revision: n.revision,
        createdAt: n.date,
      })),
    recipe: {
      title: r.title,
      subtitle: r.subtitle,
      sourceUrl: r.sourceUrl,
      attribution: r.attribution,
      yield: r.yield,
      tags: r.tags,
      makeAhead: r.makeAhead,
      photo: r.photos?.[0],
      times:
        r.originalTimes ||
        Object.entries(r.times || {})
          .map(([k, v]) => k + " " + v)
          .join(" / "),
      ingredients: r.ingredientGroups.map((g) => ({
        title: g.heading,
        items: g.ingredients.map((i) => {
          const q = i.quantity,
            range = q && "min" in q ? q : null;
          return {
            ...product(i),
            id:i.id,
            line: i.line,
            quantity: number(q && "min" in q ? q.min : q),
            maxQuantity: number(range?.max ?? null),
            unit: i.unit || undefined,
            aisle: i.aisle,
            pantry: i.pantry ?? false,
            preparation: i.preparation || "",
            storeHint:
              i.storeHint && !/^aldi$/i.test(i.storeHint.trim())
                ? i.storeHint
                : undefined,
            packageSize: i.packageSize,
            alternatives: i.alternatives,
            equivalence: i.equivalence,
            qualifier: i.qualifier,
          };
        }),
      })),
      instructions: r.instructionGroups.map((g) => ({
        title: g.heading,
        steps: g.steps.map((v) => ({
          lead: "lead" in v ? v.lead : "",
          text: v.text,
        })),
      })),
    },
  };
}
export const aliases = [
  ["chuck roast", "beef roast", "raw"],
  ["raw beef roast", "beef roast", "raw"],
  ["roast beef", "beef roast", "raw"],
  ["roast beef", "roast beef", "cooked leftover"],
  ["leftover roast beef", "roast beef", "cooked leftover"],
  ["garbanzo beans", "chickpeas", "canned"],
].map(([alias, canonical, form]) => ({ alias, canonical, form }));
export function rank(terms: string[], items: ReturnType<typeof product>[]) {
  const matches = terms.map((requested) => {
    let rank = 0,
      interpretation: string | null = null;
    for (const i of items) {
      const exact =
        i.canonical === requested ||
        [i.form, i.canonical].filter(Boolean).join(" ") === requested;
      const alias = aliases.some(
        (a) =>
          a.alias === requested &&
          a.canonical === i.canonical &&
          a.form === i.form,
      );
      const score = exact
        ? 3
        : alias
          ? 2
          : i.canonical.includes(requested) &&
              !aliases.some(
                (a) =>
                  a.alias === requested &&
                  a.canonical === i.canonical &&
                  a.form !== i.form,
              )
            ? 1
            : 0;
      if (score > rank) {
        rank = score;
        interpretation = i.canonical + " · " + (i.form || "unspecified form");
      }
    }
    return { requested, matched: rank > 0, rank, interpretation };
  });
  return {
    matches,
    missing: matches.filter((m) => !m.matched).map((m) => m.requested),
    score: matches.reduce((s, m) => s + m.rank, 0),
  };
}
export const current =
  "SELECT seq,snapshot FROM revisions WHERE seq IN (SELECT MAX(seq) FROM revisions GROUP BY recipeId) AND json_extract(snapshot,'$.deletedAt') IS NULL";
export async function directory(db: D1Database, u: URL) {
  const p = u.searchParams,
    q = (p.get("q") || "").trim().toLowerCase(),
    tag = (p.get("tag") || "").toLowerCase(),
    collection = p.get("collection") || "",
    page = Number(p.get("page") ?? 1);
  const terms = (p.get("ingredients") || "")
    .toLowerCase()
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  if (
    q.length > 100 ||
    tag.length > 200 ||
    collection.length > 200 ||
    terms.length > 8 ||
    terms.some((t) => t.length > 80) ||
    !Number.isInteger(page) ||
    page < 1 ||
    page > 100
  )
    return null;
  const interpretations = aliases.filter((a) => terms.includes(a.alias));
  const select =
    "SELECT seq,json_extract(snapshot,'$.id') id,json_extract(snapshot,'$.title') title,json_extract(snapshot,'$.slug') slug,json_extract(snapshot,'$.createdAt') createdAt,json_extract(snapshot,'$.revision') revision,json_extract(snapshot,'$.aliases') aliases,json_extract(snapshot,'$.tags') tags,json_extract(snapshot,'$.collections') collections FROM (" +
    current +
    ") ORDER BY seq DESC LIMIT 2001";
  const all = (
    await db
      .prepare(select)
      .all<{
        seq: number;
        id: string;
        title: string;
        slug: string;
        createdAt: string;
        revision: number;
        aliases: string;
        tags: string;
        collections: string;
      }>()
  ).results;
  const items = new Map<number, ReturnType<typeof product>[]>();
  if (terms.length) {
    // Query the indexed current revision products. Pre-index revisions use the display-line fallback.
    const requested = [
      ...new Set([...terms, ...interpretations.map((a) => a.canonical)]),
    ];
    const placeholders = requested.map(() => "?").join(",");
    const sql =
      "SELECT seq,canonical,form FROM products WHERE seq IN (SELECT seq FROM (" +
      current +
      ")) AND (canonical IN (" +
      placeholders +
      ") OR " +
      terms
        .map(() => "instr(canonical,?)>0 OR form||' '||canonical=?")
        .join(" OR ") +
      ") LIMIT 20001";
    const products = (
      await db
        .prepare(sql)
        .bind(...requested, ...terms.flatMap((t) => [t, t]))
        .all<{ seq: number; canonical: string; form: string }>()
    ).results;
    if (products.length > 20000) throw Error("Too many ingredient results");
    for (const i of products) {
      if (!items.has(i.seq)) items.set(i.seq, []);
      items.get(i.seq)!.push(i);
    }
    const legacy = await db
      .prepare(
        "SELECT seq,snapshot FROM (" +
          current +
          ") live WHERE NOT EXISTS(SELECT 1 FROM products WHERE products.seq=live.seq) LIMIT 101",
      )
      .all<{ seq: number; snapshot: string }>();
    if (legacy.results.length > 100) throw Error("Rebuild product index");
    for (const row of legacy.results)
      items.set(
        row.seq,
        (JSON.parse(row.snapshot) as Recipe).ingredientGroups.flatMap((g) =>
          g.ingredients.map(product),
        ),
      );
  }
  const tags = new Set<string>(),
    members: {
      id: string;
      title: string;
      recipe_id: string;
      position: number;
    }[] = [];
  const results = all
    .slice(0, 2000)
    .flatMap((v) => {
      const labels: string[] = JSON.parse(v.tags),
        groups: NonNullable<Recipe["collections"]> = JSON.parse(
          v.collections || "[]",
        );
      labels.forEach((t) => tags.add(t));
      groups.forEach((g) => members.push({ ...g, recipe_id: v.id }));
      const member = groups.find((g) => g.id === collection);
      if (
        (collection && !member) ||
        (tag && !labels.some((t) => t.toLowerCase() === tag)) ||
        (q &&
          ![v.title, ...labels, ...JSON.parse(v.aliases || "[]")].some((t) =>
            t.toLowerCase().includes(q),
          ))
      )
        return [];
      const matched = rank(terms, items.get(v.seq) || []);
      if (terms.length && !matched.score) return [];
      return [
        {
          id: v.id,
          title: v.title,
          revision: v.revision,
          createdAt: v.createdAt,
          tags: labels,
          url: u.origin + link(v as unknown as Recipe),
          position: member?.position ?? 0,
          ...matched,
        },
      ];
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.position - b.position ||
        b.createdAt.localeCompare(a.createdAt) ||
        a.id.localeCompare(b.id),
    );
  return {
    tags: [...tags].sort(),
    members: members.sort(
      (a, b) => a.id.localeCompare(b.id) || a.position - b.position,
    ),
    data: {
      results: results.slice((page - 1) * 20, page * 20),
      page,
      hasMore: results.length > page * 20,
      candidateLimitReached: all.length > 2000,
      interpretations,
      url: u.href,
      notice:
        "Only ingredients were compared. Check the recipe for other items.",
    },
  };
}
