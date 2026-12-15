import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {clean} from "./storage.mjs";
import {validateBundle} from "./book/portable.ts";
const bundle=JSON.parse(readFileSync(process.argv[2],"utf8"));
const manifest=await validateBundle(bundle);
assert.equal(manifest.sha256,"b0390414c6b90cf0639c87cd037c43b261978f5b9e5c58fc5f6acd625329bf28");
assert.equal(manifest.recipes,22);assert.equal(manifest.revisions,27);assert.equal(manifest.archives,31);
const db=clean(":memory:",{format:1,...bundle.data});
try{
 const recipes=db.prepare("SELECT COUNT(DISTINCT recipeId) n FROM revisions").get().n;
 assert.equal(recipes,22);assert.equal(db.prepare("SELECT COUNT(*) n FROM revisions").get().n,27);
 assert.equal(db.prepare("SELECT COUNT(*) n FROM archives").get().n,31);
 assert.equal(db.prepare("SELECT COUNT(*) n FROM products").get().n,457);
 const pantry=db.prepare("SELECT items FROM pantry ORDER BY revision DESC LIMIT 1").get();
 const archived=db.prepare("SELECT raw FROM archives WHERE sourceId='pantry:1'").get();
 assert.deepEqual(JSON.parse(pantry.items),JSON.parse(archived.raw).items);
 assert.equal(String(JSON.parse(archived.raw).sourceRevision),"6");
 for(const table of ["aliases","receipts","commands"]){const row=db.prepare("SELECT raw FROM archives WHERE sourceId=?").get("legacy-table:"+table);assert(row);assert.equal(JSON.parse(row.raw).sourceTable,table);}
 console.log("PASS migration bundle checksum, history, pantry and legacy audit archives: 22 recipes, 27 revisions, 31 archives, 457 products.");
}finally{db.close()}
