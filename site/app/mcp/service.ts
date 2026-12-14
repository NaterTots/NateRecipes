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
  return result.results
    .map((row) => JSON.parse(row.snapshot) as Recipe)
    .filter((r) => !r.deletedAt);
}
export async function publicPage(db: D1Database, id?: string, page = 0) {
  const records = id
    ? await rows(db, latest + " AND recipeId=?", id)
    : await rows(
        db,
        latest + " ORDER BY seq DESC LIMIT 21 OFFSET ?",
        Math.min(page, 100000) * 20,
      );
  return records.map((r) => ({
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
      url = (id: string) => base + "/?recipe=" + encodeURIComponent(id);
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
        const hits = recipes.filter(
          (r) =>
            (!a.filters?.tag ||
              r.tags.some((t) => key(t) === key(a.filters.tag))) &&
            (!a.filters?.ingredient ||
              r.ingredientGroups.some((g) =>
                g.ingredients.some((i) =>
                  key(i.line + " " + (i.canonicalName ?? "")).includes(
                    key(a.filters.ingredient),
                  ),
                ),
              )) &&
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
              ),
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
            .map((r) => ({ ...summary(r), url: url(r.id) })),
          cursor:
            (a.cursor ?? 0) + (a.limit ?? 10) < hits.length
              ? (a.cursor ?? 0) + (a.limit ?? 10)
              : null,
        };
      }
      const existing = recipes.find((r) => r.id === a.recipeId);
      if (name === "get_recipe") {
        if (!existing)
          fail("not_found", "recipeId", "Search for the recipe first.");
        return { status: "ok", recipe: existing, url: url(existing.id) };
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
        recipes.push(r);
        changedIds = [r.id];
      } else {
        if (!existing)
          fail(
            "not_found",
            "recipeId",
            "Search again. Never create a replacement.",
          );
        r = existing;
        if (r.revision !== a.expectedRevision)
          fail(
            "revision_conflict",
            "expectedRevision",
            "Read again and recheck requested changes.",
            { currentRevision: r.revision },
          );
        if (name === "append_note") {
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
        } else changedIds = edit(r, a.changes, warnings);
        r.revision++;
        r.updatedAt = now;
      }
      validateRecord(r);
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
        url: url(r.id),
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
      if ((await stmt.run()).meta.changes === 1) return result;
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
