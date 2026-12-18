import { checked } from "./grocery-store.ts";
import { digest } from "../app/mcp/service.ts";
import { validateRecord, type Recipe } from "../app/mcp/domain.ts";
import { photos } from "./photos.ts";
type Revision = {
  seq: number;
  recipeId: string;
  revision: number;
  actor: string;
  hash: string;
  requestId: string;
  snapshot: string;
  receipt: string;
  at: string;
  operation: string;
};
type Data = {
  groceryCatalog?: {
    revision: number;
    at: string;
    action: string;
    snapshot: string;
    requestId: string | null;
  }[];
  revisions: Revision[];
  pantry: { revision: number; items: string; at: string }[];
  archives: { sourceId: string; raw: string; format: number }[];
  assets: Record<string, string>;
};
export async function pack(data: Data) {
  const checksums = Object.fromEntries(
    await Promise.all(
      Object.entries(data.assets).map(async ([name, bytes]) => [
        name,
        await digest(bytes),
      ]),
    ),
  );
  return {
    format: 2,
    manifest: {
      algorithm: "SHA-256 canonical JSON",
      sha256: await digest(data),
      checksums,
      recipes: new Set(data.revisions.map((r) => r.recipeId)).size,
      revisions: data.revisions.length,
      archives: data.archives.length,
      pantry: data.pantry.length,
    },
    data,
  };
}
export async function exportBook(db: D1Database) {
  const [revisions, archives, pantry, catalog] = await db.batch([
    db.prepare("SELECT * FROM revisions ORDER BY seq"),
    db.prepare("SELECT * FROM archives ORDER BY sourceId"),
    db.prepare("SELECT * FROM pantry ORDER BY revision"),
    db.prepare("SELECT * FROM groceryCatalog ORDER BY revision"),
  ]);
  const data = {
    groceryCatalog: catalog.results,
    revisions: revisions.results,
    archives: archives.results,
    pantry: pantry.results,
    assets: photos,
  } as Data;
  const bundle = await pack(data);
  await validateBundle(bundle);
  return bundle;
}
export async function validateBundle(bundle: Awaited<ReturnType<typeof pack>>) {
  const check = (ok: boolean) => {
    if (!ok) throw Error("Invalid backup");
  };
  check(bundle.format === 2);
  const { data } = bundle;
  const rebuilt = await pack(data);
  check((await digest(bundle.manifest)) === (await digest(rebuilt.manifest)));
  const versions = new Map<string, number>(),
    requests = new Set<string>();
  for (const [path, bytes] of Object.entries(data.assets)) {
    check(
      /^\/photos\/[\w-]+\.(?:webp|jpe?g)$/.test(path) &&
        typeof bytes === "string" &&
        atob(bytes).length > 0,
    );
  }
  for (const [idx, row] of data.revisions.entries()) {
    const r: Recipe = JSON.parse(row.snapshot),
      receipt = JSON.parse(row.receipt);
    validateRecord(r);
    check(
      row.seq === idx + 1 &&
        r.revision === (versions.get(r.id) ?? 0) + 1 &&
        r.revision === row.revision &&
        row.recipeId === r.id,
    );
    check(
      receipt.status === "ok" &&
        receipt.recipeId === r.id &&
        receipt.revision === r.revision &&
        receipt.receipt.sequence === row.seq &&
        receipt.receipt.requestId === row.requestId &&
        receipt.receipt.operation === row.operation,
    );
    check(/^[a-f0-9]{64}$/.test(row.hash) && /^[a-f0-9]{64}$/.test(row.actor));
    const key = row.actor + "|" + row.requestId;
    check(!requests.has(key));
    requests.add(key);
    versions.set(r.id, r.revision);
    const ids = [
      ...r.ingredientGroups.flatMap((g) => [
        g.id,
        ...g.ingredients.map((i) => i.id),
      ]),
      ...r.instructionGroups.flatMap((g) => [
        g.id,
        ...g.steps.map((s) => s.id),
      ]),
      ...r.notes.map((n) => n.id),
    ];
    check(
      new Set(ids).size === ids.length &&
        ids.every((id) => typeof id === "string" && !!id),
    );
    check(
      r.notes.every((n) => n.recipeId === r.id && n.revision <= r.revision),
    );
    for (const p of r.photos ?? []) check(Object.hasOwn(data.assets, p.path));
  }
  data.groceryCatalog?.forEach((row, i) => {
    check(row.revision === data.pantry.length + i + 1);
    checked(JSON.parse(row.snapshot));
  });
  data.pantry.forEach((p, i) => {
    const items = JSON.parse(p.items);
    check(
      p.revision === i + 2 &&
        Array.isArray(items) &&
        items.length <= 300 &&
        items.every((t) => typeof t === "string"),
    );
  });
  check(
    new Set(data.archives.map((a) => a.sourceId)).size === data.archives.length,
  );
  return bundle.manifest;
}
