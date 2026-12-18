import { product } from "./book/catalog.ts";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
export function clean(
  path = ":memory:",
  backup = { format: 1, revisions: [], archives: [] },
) {
  if (existsSync(path) || backup.format !== 1)
    throw Error("Require new file and format 1");
  const db = new DatabaseSync(path);
  db.exec(
    readFileSync(
      new URL("./drizzle/0000_certain_network.sql", import.meta.url),
      "utf8",
    ),
  );
  db.exec(
    readFileSync(
      new URL("./drizzle/0001_dry_micromax.sql", import.meta.url),
      "utf8",
    ),
  );
  db.exec(
    readFileSync(
      new URL("./drizzle/0002_wealthy_gateway.sql", import.meta.url),
      "utf8",
    ),
  );
  db.exec("BEGIN");
  for (const table of ["revisions", "archives", "pantry", "groceryCatalog"]) {
    const keys = db
      .prepare("PRAGMA table_info(" + table + ")")
      .all()
      .map((v) => v.name);
    const stmt = db.prepare(
      "INSERT INTO " + table + " VALUES(" + keys.map(() => "?").join(",") + ")",
    );
    for (const row of backup[table] ?? []) stmt.run(...keys.map((k) => row[k]));
  }
  const insert = db.prepare("INSERT OR IGNORE INTO products VALUES(?,?,?)");
  for (const row of backup.revisions) {
    for (const g of JSON.parse(row.snapshot).ingredientGroups)
      for (const item of g.ingredients) {
        const p = product(item);
        insert.run(row.seq, p.canonical, p.form);
      }
  }
  db.exec("COMMIT");
  return db;
}
export function dump(db) {
  return {
    format: 1,
    ...(db.prepare("SELECT COUNT(*) AS n FROM groceryCatalog").get().n
      ? {
          groceryCatalog: db
            .prepare("SELECT * FROM groceryCatalog ORDER BY revision")
            .all(),
        }
      : {}),
    ...(db.prepare("SELECT COUNT(*) AS n FROM pantry").get().n
      ? { pantry: db.prepare("SELECT * FROM pantry ORDER BY revision").all() }
      : {}),
    revisions: db.prepare("SELECT * FROM revisions ORDER BY seq").all(),
    archives: db.prepare("SELECT * FROM archives ORDER BY sourceId").all(),
  };
}
export const adapter = (db) => ({
  batch(stmts) {
    db.exec("BEGIN");
    try {
      const results = stmts.map((s) => (s.read ? s.all() : s.run()));
      db.exec("COMMIT");
      return results;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  },
  prepare(q) {
    const s = db.prepare(q);
    const bind = (...a) => ({
      read: q.startsWith("SELECT"),
      first: () => s.get(...a),
      all: () => ({ results: s.all(...a) }),
      run: () => ({ meta: s.run(...a) }),
    });
    return { ...bind(), bind };
  },
});
if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , op, path, json] = process.argv;
  if (op === "restore")
    clean(path, JSON.parse(readFileSync(json, "utf8"))).close();
  else if (op === "export")
    writeFileSync(
      json,
      JSON.stringify(dump(new DatabaseSync(path, { readOnly: true }))),
      { flag: "wx" },
    );
  else throw Error("Use export DB NEW_JSON or restore NEW_DB JSON");
}
