import {
  sqliteTable,
  integer,
  text,
  uniqueIndex,
  index,
} from "drizzle-orm/sqlite-core";
// One immutable row commits a snapshot, audit identity and receipt together.
export const revisions = sqliteTable(
  "revisions",
  {
    seq: integer().primaryKey(),
    recipeId: text().notNull(),
    revision: integer().notNull(),
    actor: text().notNull(),
    requestId: text().notNull(),
    hash: text().notNull(),
    operation: text().notNull(),
    at: text().notNull(),
    snapshot: text().notNull(),
    receipt: text().notNull(),
  },
  (t) => [
    uniqueIndex("recipe_version").on(t.recipeId, t.revision),
    uniqueIndex("request_key").on(t.actor, t.requestId),
  ],
);
export const archives = sqliteTable("archives", {
  sourceId: text().primaryKey(),
  format: integer().notNull(),
  sourceRevision: text().notNull(),
  destinationRevision: integer(),
  raw: text().notNull(),
});

export const pantry = sqliteTable("pantry", {
  revision: integer().primaryKey(),
  items: text().notNull(),
  at: text().notNull(),
});
export const products = sqliteTable(
  "products",
  {
    seq: integer().notNull(),
    canonical: text().notNull(),
    form: text().notNull(),
  },
  (t) => [
    uniqueIndex("by_revision").on(t.seq, t.canonical, t.form),
    index("by_product").on(t.canonical, t.form, t.seq),
  ],
);

export const groceryCatalog = sqliteTable("groceryCatalog", {
  revision: integer().primaryKey(),
  at: text().notNull(),
  action: text().notNull(),
  snapshot: text().notNull(),
  requestId: text().unique(),
});
