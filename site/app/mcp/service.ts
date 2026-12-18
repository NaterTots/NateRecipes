import { readCatalog, commit } from "../../book/grocery-store.ts";
import { resolver, assign, lineRef, norm } from "../../book/shopping.ts";
import { current } from "../../book/catalog.ts";
import { photos } from "../../book/photos.ts";
import {
  link,
  slug,
  indexStatement,
  rank,
  product,
} from "../../book/catalog.ts";
import { inputs, fail, edit, validateRecord, build } from "./domain.ts";
import type { Recipe } from "./domain.ts";
export type Owner = { email?: string; actor?: string };
export async function authorized(h: Headers, owner?: Owner) {
  const id = h.get("oai-authenticated-user-id");
  return (
    !!id &&
    !!owner?.email &&
    !!owner.actor &&
    h.get("oai-authenticated-user-email") === owner.email &&
    (await digest(id)) === owner.actor
  );
}
const key = (s: string) =>
  s.normalize("NFKC").toLowerCase().trim().replace(/\s+/g, " ");
function source(s?: string) {
  if (!s) return "";
  const u = new URL(s);
  u.hash = "";
  u.searchParams.sort();
  return u.href.replace(/\/$/, "");
}
const canonical = (a: any): any =>
  Array.isArray(a)
    ? a.map(canonical)
    : a && typeof a === "object"
      ? Object.fromEntries(
          Object.keys(a)
            .sort()
            .map((k) => [k, canonical(a[k])]),
        )
      : a;
export async function digest(a: unknown) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(canonical(a))),
  );
  return Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
const latest =
  "SELECT snapshot FROM revisions WHERE seq IN (SELECT MAX(seq) FROM revisions GROUP BY recipeId)";
async function rows(
  db: D1Database,
  query: string,
  ...args: (number | string)[]
) {
  const stmt = db.prepare(query);
  const result = await (args.length ? stmt.bind(...args) : stmt).all<{
    snapshot: string;
  }>();
  return result.results.map((row) => JSON.parse(row.snapshot) as Recipe);
}
export async function publicPage(db: D1Database, id?: string, page = 0) {
  const records = id
    ? await rows(db, latest + " AND recipeId=?", id)
    : await rows(
        db,
        latest + " ORDER BY seq DESC LIMIT 21 OFFSET ?",
        Math.min(page, 100000) * 20,
      );
  return records
    .filter((r) => !r.deletedAt)
    .map((r) => ({
      id: r.id,
      title: r.title,
      revision: r.revision,
      yield: r.yield,
      tags: r.tags,
      times: r.times,
      sourceUrl: r.sourceUrl,
      attribution: r.attribution,
      ingredientGroups: r.ingredientGroups.map((g) => ({
        id: g.id,
        heading: g.heading,
        ingredients: g.ingredients.map(({ id, line }) => ({ id, line })),
      })),
      instructionGroups: r.instructionGroups.map((g) => ({
        id: g.id,
        heading: g.heading,
        steps: g.steps.map((v) => ({
          id: v.id,
          text: v.text,
          lead: "lead" in v ? v.lead : undefined,
        })),
      })),
      notes: r.notes.map(({ id, date, text }) => ({ id, date, text })),
    }));
}
const fingerprint = (s: string) =>
  key(s)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .sort()
    .join(" ");
const summary = (r: Recipe) => ({
  id: r.id,
  title: r.title,
  revision: r.revision,
  times: r.times ?? {},
  tags: [...r.tags],
  ingredients: r.ingredientGroups.flatMap((g) => g.ingredients).length,
  steps: r.instructionGroups.flatMap((g) => g.steps).length,
  notes: r.notes.length,
});
export async function call(
  db: D1Database,
  name: string,
  args: any,
  headers: Headers,
  owner: Owner | undefined,
  base: string,
): Promise<any> {
  try {
    if (!(await authorized(headers, owner)))
      fail("unauthorized", "identity", "Sign in as the recipe owner.");
    if (!Object.hasOwn(inputs, name))
      fail("validation_error", "name", "Unknown tool.");
    const parsed = inputs[name as keyof typeof inputs].safeParse(args);
    if (!parsed.success) {
      const e = parsed.error.issues[0];
      fail(
        "validation_error",
        e.path.join(".") || "arguments",
        e.message + " Correct this field and retry.",
      );
    }
    const a: any = parsed.data,
      actor = await digest(headers.get("oai-authenticated-user-id")!),
      hash = await digest([actor, name, a]),
      url = (r: Recipe) => base + link(r);
    if (name.includes("grocery_") || name === "list_unrecognized_ingredients") {
      const { catalog, revision } = await readCatalog(db);
      const resolve = resolver(catalog);
      const active = catalog.products.filter((p) => !p.into);
      const result = { status: "ok", catalogRevision: revision };
      if (name === "search_grocery_products") {
        const match = resolve(a.query, a.form);
        return {
          ...result,
          match: match.known
            ? { productId: match.p.id, name: match.p.name, part: match.part }
            : null,
          products: active
            .filter((p) =>
              [
                p.name,
                ...(p.aliases ?? []),
                ...(p.parts?.flatMap((x) => x.aliases) ?? []),
              ].some((s) => norm(s).includes(norm(a.query))),
            )
            .slice(0, 20)
            .map((p) => ({ id: p.id, name: p.name })),
        };
      }
      if (name === "list_unrecognized_ingredients") {
        const list = (await rows(db, current)).flatMap((r) =>
          r.ingredientGroups.flatMap((g) =>
            g.ingredients.flatMap((i) => {
              const v = product(i),
                hit = resolve(v.canonical, v.form, i.line, lineRef(r.id, i.id));
              return hit.known
                ? []
                : [
                    {
                      recipeId: r.id,
                      title: r.title,
                      revision: r.revision,
                      ingredientId: i.id,
                      line: i.line,
                      proposed: hit.p.name,
                    },
                  ];
            }),
          ),
        );
        const offset = a.cursor ?? 0;
        return {
          ...result,
          total: list.length,
          items: list.slice(offset, offset + 30),
          cursor: list.length > offset + 30 ? offset + 30 : null,
        };
      }
      const p = active.find((p) => p.id === a.productId);
      if (name === "get_grocery_product") {
        if (!p) fail("not_found", "productId", "Search for a product.");
        return { ...result, product: p };
      }
      const requestKey = a.requestId + ":" + hash;
      const prior = await db
        .prepare(
          "SELECT revision,requestId FROM groceryCatalog WHERE substr(requestId,1,length(requestId)-65)=?",
        )
        .bind(a.requestId)
        .first<{ revision: number; requestId: string }>();
      if (prior && prior.requestId !== requestKey)
        fail("revision_conflict", "requestId", "Request ID was already used.");
      const receipt = (n: number) => ({
        status: "ok",
        catalogRevision: n,
        receipt: { requestId: a.requestId, operation: name, revision: n },
      });
      if (prior) return receipt(prior.revision);
      if (!p) fail("not_found", "productId", "Search for a product.");
      const [r] = await rows(db, current + " AND recipeId=?", a.recipeId);
      if (
        !r ||
        r.revision !== a.expectedRevision ||
        revision !== a.expectedCatalogRevision
      )
        fail(
          "revision_conflict",
          "expectedRevision",
          "Read recipe and catalog again.",
        );
      const item = r.ingredientGroups
        .flatMap((g) => g.ingredients)
        .find((i) => i.id === a.ingredientId);
      if (!item) fail("not_found", "ingredientId", "Check ingredient ID.");
      const v = product(item);
      assign(
        catalog,
        lineRef(r.id, item.id),
        v.canonical,
        v.form,
        p.id,
        a.scope === "matching_names",
      );
      const saved = await commit(
        db,
        revision,
        catalog,
        "Mapped " + v.canonical + " to " + p.name,
        requestKey,
      );
      if (!saved)
        fail(
          "revision_conflict",
          "expectedCatalogRevision",
          "Read the latest catalog.",
        );
      return receipt(saved.revision);
    }
    if (name === "get_recipe_version") {
      if (a.revision) {
        const [record] = await rows(
          db,
          "SELECT snapshot FROM revisions WHERE recipeId=? AND revision=?",
          a.recipeId,
          a.revision,
        );
        if (!record) fail("not_found", "revision", "No such version.");
        return { status: "ok", recipe: record, url: url(record) };
      }
      const versions = await db
        .prepare(
          "SELECT revision,at,operation FROM revisions WHERE recipeId=? AND revision<? ORDER BY revision DESC LIMIT 21",
        )
        .bind(a.recipeId, a.beforeRevision ?? Number.MAX_SAFE_INTEGER)
        .all<{ revision: number }>();
      return {
        status: "ok",
        versions: versions.results.slice(0, 20),
        beforeRevision:
          versions.results.length > 20 ? versions.results[19].revision : null,
      };
    }
    if (name === "list_recipes") {
      const n = a.limit ?? 10,
        offset = a.cursor ?? 0;
      const page = await rows(
        db,
        latest +
          " AND json_extract(snapshot,'$.deletedAt') IS " +
          (a.deleted ? "NOT " : "") +
          "NULL ORDER BY recipeId LIMIT ? OFFSET ?",
        n + 1,
        offset,
      );
      return {
        status: "ok",
        results: page.slice(0, n).map((r) => ({ ...summary(r), url: url(r) })),
        cursor: page.length > n ? offset + n : null,
      };
    }
    for (let attempt = 0; attempt < 4; attempt++) {
      const state = await db
        .prepare("SELECT COALESCE(MAX(seq),0) AS seq FROM revisions")
        .first<{ seq: number }>();
      const seq = state!.seq;
      const recipes =
        name === "search_recipes" || name === "create_recipe"
          ? await rows(db, latest + " ORDER BY recipeId")
          : await rows(db, latest + " AND recipeId=?", a.recipeId);
      if (name === "search_recipes") {
        const terms = (a.filters?.ingredient ?? "")
          .split(",")
          .map(key)
          .filter(Boolean);
        const scores = new Map<string, number>();
        const hits = recipes
          .filter((r) => !r.deletedAt)
          .filter((r) => {
            const items = r.ingredientGroups.flatMap((g) =>
              g.ingredients.map(product),
            );
            const score = rank(
              terms.length ? terms : [key(a.query)],
              items,
            ).score;
            scores.set(r.id, score);
            return !terms.length || score > 0;
          })
          .filter(
            (r) =>
              (!a.filters?.tag ||
                r.tags.some((t) => key(t) === key(a.filters.tag))) &&
              ((!terms.length && !!scores.get(r.id)) ||
                key(a.query)
                  .split(" ")
                  .every((q) =>
                    key(
                      [
                        r.id,
                        r.title,
                        r.slug,
                        ...(r.aliases ?? []),
                        ...r.tags,
                        ...r.ingredientGroups.flatMap((g) =>
                          g.ingredients.map(
                            (i) => i.line + " " + (i.canonicalName ?? ""),
                          ),
                        ),
                      ].join(" "),
                    ).includes(q),
                  )),
          )
          .sort(
            (a, b) =>
              scores.get(b.id)! - scores.get(a.id)! || a.id.localeCompare(b.id),
          );
        return {
          status: "ok",
          match:
            hits.length === 0
              ? "empty"
              : hits.length === 1
                ? "unique"
                : "ambiguous",
          count: hits.length,
          results: hits
            .slice(a.cursor ?? 0, (a.cursor ?? 0) + (a.limit ?? 10))
            .map((r) => ({ ...summary(r), url: url(r) })),
          cursor:
            (a.cursor ?? 0) + (a.limit ?? 10) < hits.length
              ? (a.cursor ?? 0) + (a.limit ?? 10)
              : null,
        };
      }
      const existing = recipes.find((r) => r.id === a.recipeId);
      if (name === "get_recipe") {
        if (!existing || existing.deletedAt)
          fail("not_found", "recipeId", "Search for the recipe first.");
        return { status: "ok", recipe: existing, url: url(existing) };
      }
      const prior = await db
        .prepare(
          "SELECT hash,receipt FROM revisions WHERE actor=? AND requestId=?",
        )
        .bind(actor, a.requestId)
        .first<{ hash: string; receipt: string }>();
      if (prior) {
        if (prior.hash !== hash)
          fail(
            "revision_conflict",
            "requestId",
            "Request ID already committed with other content. Verify state before using a new ID.",
          );
        return JSON.parse(prior.receipt);
      }
      if (existing?.deletedAt && name !== "restore_recipe")
        fail(
          "not_found",
          "recipeId",
          "Recipe deleted. Only restore with explicit intent.",
        );
      const now = new Date().toISOString(),
        warnings: string[] = [];
      if (
        (await db
          .prepare("SELECT COUNT(*) AS n FROM revisions WHERE seq>? AND at>?")
          .bind(seq - 30, new Date(Date.now() - 60000).toISOString())
          .first<{ n: number }>())!.n >= 30
      )
        fail(
          "retryable_error",
          "requestId",
          "Wait one minute and retry with the same ID.",
        );
      const before = existing ? structuredClone(existing) : null;
      let r: Recipe, changedIds: string[], noteId: string | undefined;
      if (name === "create_recipe") {
        const candidates = recipes.filter(
          (v) =>
            key(v.title) === key(a.recipe.title) ||
            (v.aliases ?? []).some((t) => key(t) === key(a.recipe.title)) ||
            (!!fingerprint(v.title) &&
              fingerprint(v.title) === fingerprint(a.recipe.title)) ||
            (a.recipe.sourceUrl &&
              source(v.sourceUrl) === source(a.recipe.sourceUrl)),
        );
        const dup = candidates[0];
        if (dup && !a.intentionalVariant)
          fail(
            "possible_duplicate",
            "recipe",
            "Read the existing recipe before proceeding.",
            {
              recipeId: dup.id,
              revision: dup.revision,
              candidates: candidates.slice(0, 10).map(summary),
            },
          );
        r = build(a.recipe, crypto.randomUUID(), now, warnings);
        r.slug = slug(r);
        changedIds = [r.id];
      } else {
        if (!existing)
          fail(
            "not_found",
            "recipeId",
            "Search again. Never create a replacement.",
          );
        r = existing;
        r.slug = slug(r);
        if (r.revision !== a.expectedRevision)
          fail(
            "revision_conflict",
            "expectedRevision",
            "Read again and recheck requested changes.",
            { currentRevision: r.revision },
          );
        if (name === "delete_recipe") {
          r.deletedAt = now;
          changedIds = [r.id];
        } else if (name === "restore_recipe") {
          const [past] = await rows(
            db,
            "SELECT snapshot FROM revisions WHERE recipeId=? AND revision=?",
            r.id,
            a.restoreRevision,
          );
          if (!past || past.deletedAt)
            fail(
              "not_found",
              "restoreRevision",
              "Select a live historical revision.",
            );
          r = {
            ...past,
            notes: r.notes,
            slug: r.slug,
            revision: r.revision,
            deletedAt: null,
          };
          changedIds = [r.id];
        } else if (name === "append_note") {
          noteId = crypto.randomUUID();
          r.notes.push({
            id: noteId,
            recipeId: r.id,
            text: a.text,
            date: now,
            type: a.type,
            revision: r.revision + 1,
          });
          changedIds = [noteId];
        } else {
          changedIds = edit(r, a.changes, warnings);
          if (before && before.title !== r.title) {
            r.aliases = [...new Set([...(r.aliases || []), before.title])];
            const others = await rows(db, latest + " AND recipeId<>?", r.id);
            const other = others.find((o) => key(o.title) === key(r.title));
            if (other)
              fail("possible_duplicate", "title", "Title is in use.", {
                recipeId: other.id,
              });
          }
        }
        r.revision++;
        r.updatedAt = now;
      }
      if (r.photos?.some((photo) => !Object.hasOwn(photos, photo.path)))
        fail("validation_error", "photos", "Select a bundled photo asset.");
      validateRecord(r);
      if (name === "create_recipe" || name === "update_recipe") {
        const resolve = resolver((await readCatalog(db)).catalog);
        const pending = new Set<string>();
        for (const g of r.ingredientGroups)
          for (const i of g.ingredients) {
            const v = product(i);
            const hit = resolve(
              v.canonical,
              v.form,
              [i.line, i.qualifier, i.preparation].join(" "),
              lineRef(r.id, i.id),
            );
            if (!hit.known) pending.add(hit.p.name);
          }
        if (pending.size)
          warnings.push(
            "Available in Grocery Admin for review: " +
              [...pending].slice(0, 20).join(", "),
          );
      }
      const result = {
        receipt: {
          requestId: a.requestId,
          operation: name,
          at: now,
          sequence: seq + 1,
        },
        changedFields: a.changes?.map((c: { op: string }) => c.op) ?? [
          noteId ? "notes" : "recipe",
        ],
        status: "ok",
        recipeId: r.id,
        revision: r.revision,
        url: url(r),
        warnings,
        changedIds,
        ...(noteId ? { noteId } : {}),
        before: before ? summary(before) : null,
        after: summary(r),
      };
      // Compare the global sequence inside the same statement as the insert.
      // Concurrent creates must recheck duplicate candidates as well as request IDs.
      const stmt = db
        .prepare(
          `INSERT INTO revisions(seq,recipeId,revision,actor,requestId,hash,operation,at,snapshot,receipt)
       SELECT ?,?,?,?,?,?,?,?,?,? WHERE (SELECT COALESCE(MAX(seq),0) FROM revisions)=?`,
        )
        .bind(
          seq + 1,
          r.id,
          r.revision,
          actor,
          a.requestId,
          hash,
          name,
          now,
          JSON.stringify(r),
          JSON.stringify(result),
          seq,
        );
      const [commit] = await db.batch([
        stmt,
        indexStatement(db, r, seq + 1, hash),
      ]);
      if (commit.meta.changes === 1) return result;
    }
    return {
      status: "retryable_error",
      message: "Busy. Retry with the same request ID.",
    };
  } catch (e: any) {
    return (
      e.detail ?? {
        status: "retryable_error",
        message: "Check current state and retry with the same request ID.",
      }
    );
  }
}
