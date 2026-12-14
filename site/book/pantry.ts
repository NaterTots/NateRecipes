import { z } from "zod/v4";
import { ingredientName } from "./grocery.ts";
const items = z.array(z.string().trim().min(1).max(200)).max(300);
export const pantryChange = z
  .object({
    baseRevision: z.number().int().positive(),
    add: items,
    remove: items,
  })
  .strict();
export function updatePantry(
  current: string[],
  add: string[],
  remove: string[],
) {
  const removed = new Set(remove.map(ingredientName));
  return [...new Set([...current, ...add].map(ingredientName))]
    .filter((x) => !removed.has(x))
    .sort();
}
export function pantryQuery(search: string) {
  const p = new URLSearchParams(search);
  if (!p.has("add") && !p.has("remove")) return null;
  return pantryChange.parse({
    baseRevision: Number(p.get("baseRevision")),
    add: p
      .getAll("add")
      .flatMap((x) => x.split(","))
      .filter(Boolean),
    remove: p
      .getAll("remove")
      .flatMap((x) => x.split(","))
      .filter(Boolean),
  });
}
