import { z } from "zod/v4";
const text = z.string().trim().min(1).max(4000);
const short = z.string().trim().min(1).max(200);
export const fraction = z
  .string()
  .regex(/^\d{1,6}(\/\d{1,6})?$/)
  .refine((s) => !s.includes("/") || Number(s.split("/")[1]) > 0);
export const ingredient = z
  .object({
    id: short.optional(),
    line: text,
    packageSize: short.optional(),
    alternatives: z.array(text).optional(),
    equivalence: short.optional(),
    quantity: fraction.optional(),
    maxQuantity: fraction.optional(),
    unit: short.optional(),
    canonical: short,
    form: z.string().max(200).default(""),
    preparation: z.string().max(200).default(""),
    aisle: short.default("Other"),
    storeHint: short.optional(),
    qualifier: short.optional(),
    pantry: z.boolean().default(false),
  })
  .strict();
export const recipeSchema = z
  .object({
    sourceUrl: short.optional(),
    title: short,
    subtitle: short.optional(),
    attribution: text.optional(),
    yield: short.optional(),
    times: short.optional(),
    ingredients: z
      .array(
        z
          .object({ title: short, items: z.array(ingredient).min(1).max(60) })
          .strict(),
      )
      .min(1)
      .max(15),
    instructions: z
      .array(
        z
          .object({
            title: short,
            steps: z
              .array(z.object({ lead: short, text }).strict())
              .min(1)
              .max(40),
          })
          .strict(),
      )
      .min(1)
      .max(15),
    makeAhead: text.optional(),
    tags: z.array(short).max(20).default([]),
    photo: z
      .object({
        path: z.string().regex(/^\/photos\/[a-zA-Z0-9_-]+\.(webp|jpg|jpeg)$/),
        alt: short,
      })
      .strict()
      .optional(),
  })
  .strict();
export type Recipe = z.infer<typeof recipeSchema>;
export type RecordRecipe = {
  id: string;
  revision: number;
  url: string;
  recipe: Recipe;
  notes: {
    id: string;
    createdAt: string;
    text: string;
    type?: string;
    revision: number;
  }[];
};
export function esc(v: unknown) {
  return String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}
