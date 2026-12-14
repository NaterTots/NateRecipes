import { add, fmt, mul, rat, type Rat } from "./grocery.ts";

const fractions: Record<string, string> = {
  "¼": "1/4",
  "½": "1/2",
  "¾": "3/4",
  "⅓": "1/3",
  "⅔": "2/3",
  "⅛": "1/8",
  "⅜": "3/8",
  "⅝": "5/8",
  "⅞": "7/8",
  "⅕": "1/5",
  "⅖": "2/5",
  "⅗": "3/5",
  "⅘": "4/5",
  "⅙": "1/6",
  "⅚": "5/6",
};
const number = String.raw`(?:\d+\s+\d+\/\d+|(?:\d+\s*)?[¼½¾⅓⅔⅛⅜⅝⅞⅕⅖⅗⅘⅙⅚]|\d+\/\d+|\d*\.\d+|\d+)`;
const amount = new RegExp(`(${number})(?:( *[–—-] *| to )(${number}))?`, "g");
function scaled(value: string, factor: Rat) {
  const parts = value
    .replace(/[¼½¾⅓⅔⅛⅜⅝⅞⅕⅖⅗⅘⅙⅚]/g, (c) => " " + fractions[c])
    .trim()
    .split(/\s+/);
  const total = parts.reduce<Rat>(
    (sum, s) => {
      if (!s.includes(".")) return add(sum, rat(s));
      return add(sum, [
        BigInt(s.replace(".", "")),
        10n ** BigInt(s.split(".")[1].length),
      ]);
    },
    [0n, 1n],
  );
  const result = mul(total, factor);
  return value.includes(".")
    ? String(Number(result[0]) / Number(result[1]))
    : fmt(result);
}

// Only change amounts in ingredient and yield text. Preserve package sizes,
// percentages, dimensions, step references and other descriptive numbers.
export function scaleLine(line: string, factor: Rat, yieldLine = false) {
  if (factor[0] === factor[1]) return line;
  return line.replace(amount, (match, low, separator, high, index) => {
    const before = line.slice(0, index).trimEnd(),
      after = line.slice(index + match.length);
    if (/^(?:%|°|[- ]inch|[- ]cm|[- ]mm|[- ]oz\b.*\beach\b|\s*\/)/i.test(after))
      return match;
    if (
      /^\d+\/\d+$/.test(low) &&
      low
        .split("/")
        .map(Number)
        .reduce((a: number, b: number) => a + b) === 100
    )
      return match;
    if (yieldLine) {
      if (
        before &&
        !/(?:\b(?:makes|about|serves|yields?|or|approximately)|[;·:~])$/i.test(
          before,
        )
      )
        return match;
    } else if (before) {
      if (
        /^\s*[- ]?(?:oz|g|ml|ounce[s]?)\)?\s+(?:cans?|packages?|bags?)\b/i.test(
          after,
        )
      )
        return match;
      if (
        /\b(?:cans?|loaf|loaves|jars?|bags?|packages?|box(?:es)?|bottles?)\s*\(\s*(?:about)?$/i.test(
          before,
        )
      )
        return match;
      if (
        !/(?:\b(?:of|about|approximately|plus|and|or)|[+(~])$/i.test(before) &&
        !(/\blbs?$/i.test(before) && /^\s*oz\b/i.test(after))
      )
        return match;
    }
    try {
      return (
        scaled(low, factor) + (high ? separator + scaled(high, factor) : "")
      );
    } catch {
      return match;
    }
  });
}
