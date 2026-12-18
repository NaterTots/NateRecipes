// Strip kitchen instructions while keeping product words like dried, ground and salted.
const prep =
  /^(?:(?:very|slightly|lightly|firmly|finely|roughly|freshly|thinly|coarsely)\s+)*(?:warm|hot(?= water)|cold(?! brew)|chilled|softened|melted|beaten|sifted|packed|chopped|minced|diced|sliced|grated|cubed|room[- ]temperature)(?:\s+|$)/;
export function cleanProduct(value: string) {
  let name = value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(
      /\s+for (?:the )?(?:slurry|garnish|serving|dusting|rolling|greasing|brushing)$/,
      "",
    )
    .replace(
      /(?:,\s*|\s+at )(?:(?:finely|lightly) )?(?:room temperature|softened|melted|cubed|chopped|beaten|sifted|divided)$/,
      "",
    );
  while (prep.test(name)) name = name.replace(prep, "");
  return name;
}

const aliases: Record<string, string> = {
  butter: "unsalted butter",
  sugar: "granulated sugar",
  "white sugar": "granulated sugar",
  flour: "all-purpose flour",
  "ap flour": "all-purpose flour",
  "all purpose flour": "all-purpose flour",
  vanilla: "vanilla extract",
  "vanilla extract or paste": "vanilla extract",
  "vanilla extract or vanilla paste": "vanilla extract",
  "red onions": "onions",
  "white onions": "onions",
  "yellow onions": "onions",
  "sweet onions": "onions",
  onion: "onions",
  "yellow onion": "onions",
  "white onion": "onions",
  "red onion": "onions",
  "sweet onion": "onions",
  "parmesan cheese": "parmesan",
  "kosher salt": "salt",
  "table salt": "salt",
  "turmeric powder": "turmeric",
  "fresh cilantro": "cilantro",
  "cilantro (fresh)": "cilantro",
  "fresh basil": "basil",
  "red pepper flakes": "chili flakes",
};

// Pantry entries retain components. Having juice doesn't supply zest.
export function ingredientName(value: string) {
  const name = cleanProduct(value) || value.trim().toLowerCase();
  const egg = name.match(
    /^(?:(?:small|medium|large|extra[ -]large|jumbo|whole|fresh) )*eggs?(?: (white|yolk)s?)?$/,
  );
  if (egg) return egg[1] ? "egg " + egg[1] : "eggs";
  const fruit = name.match(
    /^(?:(juice|zest) of (?:\d+ |a )?)?(?:(?:small|medium|large|fresh|freshly squeezed) )*(lemon|lime)s?(?: (juice|zest))?$/,
  );
  if (fruit) return [fruit[2], fruit[1] || fruit[3]].filter(Boolean).join(" ");
  return Object.hasOwn(aliases, name) ? aliases[name] : name;
}

export function shoppingProduct(
  source: string,
  rawForm: string,
  detail: string,
) {
  let form = cleanProduct(rawForm).replace(/^(fresh|zested|juiced|raw)$/, "");
  let item = ingredientName(source);
  if (
    (item === "unsalted butter" && form === "salted") ||
    (item === "granulated sugar" &&
      /^(?:powdered|granulated|(?:light |dark )?brown)$/.test(form))
  ) {
    item = form + (item.endsWith("butter") ? " butter" : " sugar");
    form = "";
  }
  if (
    item === "all-purpose flour" &&
    /^(bread|cake|whole wheat|self-rising|almond|all-purpose)$/.test(form)
  ) {
    item = form + " flour";
    form = "";
  }
  if (
    form &&
    (item === form + " butter" ||
      item === form + " sugar" ||
      (/^(egg|lemon|lime) /.test(item) && item.endsWith(" " + form)))
  )
    form = "";
  if (/^(lemon|lime) juice$/.test(item) && form === "bottled") {
    item = "bottled " + item;
    form = "";
  }

  if (
    /^(eggs?|lemon|lime)( white| yolk| juice| zest)?$/.test(item) &&
    /^(small|medium|large|extra[ -]large|jumbo)$/.test(form)
  )
    form = "";
  if (item === "eggs" && /^(white|yolk)s?$/.test(form)) {
    item = "egg " + form.replace(/s$/, "");
    form = "";
  }
  if (/^(lemon|lime)$/.test(item)) {
    const part = /^(?:fresh )?(juice|zest)$/.exec(form)?.[1];
    if (part) {
      item += " " + part;
      form = "";
    } else if (
      /\bzest only\b|\bzest of\b/i.test(detail) &&
      !/juic/i.test(detail)
    )
      item += " zest";
    else if (
      /\bjuice only\b|\bjuice of\b/i.test(detail) &&
      !/zest/i.test(detail)
    )
      item += " juice";
  }
  const match = /^(egg|lemon|lime) (white|yolk|juice|zest)$/.exec(item);
  const canonical = match ? (match[1] === "egg" ? "eggs" : match[1]) : item;
  return { item, canonical, form, part: match?.[2] || "" };
}
