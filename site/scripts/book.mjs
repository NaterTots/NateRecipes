import { build } from "esbuild";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
const dir = "public/photos";
const files = existsSync(dir) ? readdirSync(dir) : [];
const photos = {};
for (const name of files) {
  if (!/^[\w-]+\.(?:webp|jpe?g)$/.test(name))
    throw Error("Unsupported asset path");
  photos["/photos/" + name] = readFileSync(dir + "/" + name, "base64");
}
writeFileSync(
  "book/photos.ts",
  "export const photos:Record<string,string>=" + JSON.stringify(photos) + ";\n",
);
await build({
  entryPoints: ["book/client.ts"],
  bundle: true,
  format: "esm",
  minify: true,
  target: "es2022",
  outfile: "public/app.js",
});
