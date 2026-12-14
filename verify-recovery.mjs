import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clean, dump, adapter } from "./site/storage.mjs";
import { publicPage } from "./site/app/mcp/service.ts";

const backup = JSON.parse(readFileSync(process.argv[2], "utf8"));
const db = clean(":memory:", backup);
try {
  assert.deepEqual(JSON.parse(JSON.stringify(dump(db))), backup);
  assert.equal(db.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
  assert.equal(db.prepare("PRAGMA foreign_key_check").all().length, 0);
  const latest = new Map();
  for (const row of backup.revisions) {
    const recipe = JSON.parse(row.snapshot);
    const receipt = JSON.parse(row.receipt);
    assert.equal(recipe.id, row.recipeId);
    assert.equal(recipe.revision, row.revision);
    assert.equal(recipe.revision, (latest.get(recipe.id)?.revision ?? 0) + 1);
    assert.equal(receipt.status, "ok");
    assert.equal(receipt.recipeId, recipe.id);
    assert.equal(receipt.revision, recipe.revision);
    assert.equal(receipt.receipt.requestId, row.requestId);
    assert.equal(receipt.receipt.sequence, row.seq);
    latest.set(recipe.id, recipe);
  }
  assert.equal(latest.size, 2);
  for (const recipe of latest.values()) {
    const [page] = await publicPage(adapter(db), recipe.id);
    assert.equal(page.revision, 3);
    assert.equal(page.notes.length, 1);
    assert.equal(page.notes[0].text, "Try chilled.");
    assert.equal(page.ingredientGroups[0].ingredients[2].line, "2 tbsp honey");
  }
  console.log("PASS Phase 1 synthetic restore, integrity, all rows, receipts and both recipe pages");
} finally {
  db.close();
}
