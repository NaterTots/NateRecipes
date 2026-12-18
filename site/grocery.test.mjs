import assert from "node:assert/strict";
import { kitchenVolume, groceries, ingredientName, keepText } from "./book/grocery.ts";
import { updatePantry } from "./book/pantry.ts";

function batch(items, multiplier = "1") {
  return {
    multiplier,
    recipe: {
      ingredients: items.map(
        ([canonical, quantity = "1", unit = "", extra = {}]) => ({
          items: [
            {
              canonical,
              line: canonical,
              form: "",
              aisle: "Other",
              quantity,
              unit,
              ...extra,
            },
          ],
        }),
      ),
    },
  };
}
const labels = (batches, pantry = [], estimate = false) =>
  groceries(batches, pantry, estimate)
    .map((row) => row.label)
    .sort();
const cookies = [
  [
    "Nut Horns",
    [
      ["flour", "6", "cup"],
      ["butter", "2", "cup"],
      ["sugar", "1", "tbsp"],
      ["eggs", "3", ""],
      ["sugar", "1", "cup"],
      ["egg", "1", ""],
      ["vanilla", "1", "tsp"],
    ],
  ],
  [
    "White Chocolate Cranberry Cookies",
    [
      ["softened unsalted butter", "1/2", "cup"],
      ["packed dark brown sugar", "1", "cup"],
      ["granulated sugar", "1", "cup"],
      ["eggs", "2", ""],
      ["vanilla extract", "1", "tsp"],
      ["all-purpose flour", "3", "cup"],
    ],
  ],
  [
    "Lemon Blueberry Thumbprint Cookies",
    [
      ["granulated sugar", "1/2", "cup"],
      ["lemon juice", "2", "tsp"],
      ["warm water", "1", "tbsp"],
      ["softened salted butter", "1", "cup"],
      ["granulated sugar", "1", "cup"],
      ["packed brown sugar", "1/2", "cup"],
      ["vanilla extract", "3/2", "tsp"],
      ["large eggs", "2", ""],
      ["large lemon", "1", "", { line: "1 large lemon, zest only" }],
      ["fresh lemon juice", "3", "tbsp"],
      ["all-purpose flour", "3", "cup"],
      ["granulated sugar", "1/3", "cup"],
      ["large lemon", "1", "", { line: "1 large lemon, zest only" }],
    ],
  ],
  [
    "Browned Butter Blueberry Cookies",
    [
      ["water", "1/4", "cup"],
      ["sugar", "1/2", "cup"],
      ["water for slurry", "1/3", "cup"],
      ["unsalted butter", "1", "cup"],
      ["light brown sugar", "1/2", "cup"],
      ["granulated sugar", "1/2", "cup"],
      ["large egg", "1", ""],
      ["large egg yolk", "1", ""],
      ["vanilla extract", "2", "tsp"],
      ["all-purpose flour", "3", "cup"],
      ["light brown sugar", "1/2", "cup"],
      ["all-purpose flour", "3/4", "cup"],
      ["cold unsalted butter", "4", "tbsp"],
    ],
  ],
  [
    "Spiced Holiday Chocolate Chip Cookies",
    [
      ["salted butter", "1", "cup"],
      ["all-purpose flour", "9/4", "cup"],
      ["dark brown sugar", "1", "cup"],
      ["granulated sugar", "1/2", "cup"],
      ["vanilla extract or paste", "2", "tsp"],
      ["eggs", "2", ""],
    ],
  ],
].map(([title, items]) => {
  const entry = batch(items);
  entry.recipe.title = title;
  return entry;
});
assert.deepEqual(
  labels(cookies, [], true),
  [
    "all-purpose flour, 18 cup",
    "eggs, 12",
    "water, 31/48 cup",
    "vanilla extract, 2 1/2 tbsp",
    "lemon, 2",
    "unsalted butter, 3 3/4 cup",
    "salted butter, 2 cup",
    "granulated sugar, 5 19/48 cup",
    "light brown sugar, 1 cup",
    "dark brown sugar, 2 cup",
    "brown sugar, 1/2 cup",
  ].sort(),
);
assert.ok(labels(cookies).includes("lemon, zest of 2 + 3 2/3 tbsp juice"));
const white = ["large egg white"],
  yolk = ["egg yolk"];
assert.deepEqual(labels([batch([white, yolk])]), ["eggs, 1"]);
assert.deepEqual(labels([batch([white]), batch([yolk])]), ["eggs, 2"]);
assert.deepEqual(labels([batch([white, white, yolk, ["egg"]], "2")]), [
  "eggs, 6",
]);
const juice = ["juice of 1 lemon"],
  zest = ["zest of 1 lemon"];
assert.deepEqual(labels([batch([juice, zest])]), ["lemon, 1"]);
assert.deepEqual(labels([batch([juice]), batch([zest])], [], true), [
  "lemon, 2",
]);
const citrus = [batch([["warm fresh lemon juice", "3", "tbsp"], zest])];
assert.deepEqual(labels(citrus, [], true), ["lemon, 1"]);
assert.deepEqual(labels(citrus, ["lemon juice"], true), ["lemon, 1"]);
assert.deepEqual(labels(citrus, ["lemons"]), []);
assert.deepEqual(labels([batch([white, yolk])], ["egg whites"]), ["eggs, 1"]);
assert.deepEqual(
  updatePantry(
    ["sugar", "butter"],
    ["granulated sugar", "salted butter"],
    ["softened butter"],
  ),
  ["granulated sugar", "salted butter"],
);
for (const name of [
  "peanut butter",
  "hot sauce",
  "cold brew coffee",
  "bread flour",
  "powdered sugar",
  "bottled lemon juice",
  "liquid egg whites",
  "vanilla paste",
  "ground beef",
])
  assert.equal(ingredientName(name), name);
const matches = new Set();
const rows = groceries(
  [
    batch([
      ["melted butter"],
      ["butter", "1", "", { form: "salted" }],
      ["sifted flour"],
      ["sugar", "1", "", { form: "powdered" }],
      ["flour", "1", "", { form: "bread" }],
    ]),
  ],
  ["butter", "sugar", "flour"],
  false,
  matches,
);
assert.deepEqual(matches, new Set(["unsalted butter", "all-purpose flour"]));
assert.deepEqual(
  rows.map((r) => r.label),
  ["bread flour, 1", "powdered sugar, 1", "salted butter, 1"],
);
assert.equal(keepText(rows, new Set(rows.map((r) => r.key))), "");
console.log(
  "PASS grocery defaults, five cookie recipes, overlaps and pantry coverage",
);

const shopping = groceries(cookies, [], "shopping");
const product = name => shopping.find(row => row.label.startsWith(name + ","));
for (const label of [
  "water, 1/2 cup + 2 tbsp + 1 tsp",
  "all-purpose flour, ~5 lb",
  "granulated sugar, ~2.4 lb",
  "eggs, 1 dozen",
  "lemon, ~2",
  "unsalted butter, 7 1/2 sticks",
  "salted butter, 4 sticks",
  "vanilla extract, 2 1/2 tbsp",
]) assert.equal(product(label.split(",")[0]).label, label);
assert.match(product("granulated sugar").notes.join(" "), /5 cups \+ 6 tbsp \+ 1 tsp/);
assert.equal(product("eggs").sources.length, 5);
assert.equal(product("eggs").sources[0].title, "Nut Horns");
assert.ok(product("eggs").sources.flatMap(s => s.lines).includes("1 large egg yolk"));
assert.doesNotMatch(keepText(shopping, new Set([product("eggs").key])), /dozen|Nut Horns/);
assert.equal(kitchenVolume([31n,1n]), "1/2 cup + 2 tbsp + 1 tsp");
const mixed=groceries([batch([["sugar","1","cup",{maxQuantity:"2"}],["sugar","60","g"],["butter","1","cup"]],"1/2")],["butter"],"shopping");
assert.equal(mixed.length,1);
assert.equal(mixed[0].label,"granulated sugar, 30 g + ~0.5 lb");
assert.equal(mixed[0].sources[0].lines[0],"1/2\u20131 cup sugar");
assert.equal(mixed[0].sources[0].multiplier,"1/2");
assert.deepEqual(labels([batch([white]),batch([yolk])],[],"shopping"),["eggs, 2"]);
console.log("PASS purchasing quantities, scaled contributions, ranges, units and exclusions");
