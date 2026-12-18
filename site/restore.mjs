import { validateBundle } from "./book/portable.ts";
import { clean, dump } from "./storage.mjs";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
const [, , file, destination] = process.argv;
const bundle = JSON.parse(readFileSync(file, "utf8"));
const report = await validateBundle(bundle);
const { assets, ...data } = bundle.data;
const dry = clean(":memory:", { ...data, format: 1 });
function reconcile(db) {
  const restored = dump(db);
  assert.deepEqual(
    JSON.parse(
      JSON.stringify({
        ...(data.groceryCatalog
          ? { groceryCatalog: restored.groceryCatalog ?? [] }
          : {}),
        pantry: restored.pantry ?? [],
        archives: restored.archives,
        revisions: restored.revisions,
      }),
    ),
    data,
  );
  assert.equal(
    db.prepare("PRAGMA integrity_check").get().integrity_check,
    "ok",
  );
  assert.equal(db.prepare("PRAGMA foreign_key_check").all().length, 0);
}
reconcile(dry);
dry.close();
console.log("Validated", report);
if (destination) {
  if (existsSync(destination)) throw Error("Destination must be new");
  mkdirSync(destination, { mode: 0o700 });
  mkdirSync(join(destination, "photos"));
  for (const [name, base64] of Object.entries(assets)) {
    const path = join(destination, name.slice(1));
    writeFileSync(path, Buffer.from(base64, "base64"), { flag: "wx" });
    assert.equal(readFileSync(path, "base64"), base64);
  }
  const db = clean(join(destination, "recipes.sqlite"), { ...data, format: 1 });
  reconcile(db);
  db.close();
  console.log("Restore reconciled");
}
