// Flatten a nesting-only .scss file to plain CSS: node scripts/hermones_css.mjs <in.scss> <out.css>
import { readFileSync, writeFileSync } from "node:fs";
import { browserslistToTargets, transform } from "lightningcss";

const [input, output] = process.argv.slice(2);
const source = readFileSync(input, "utf8").replace(/(^|\s)\/\/.*$/gm, "$1");
const { code, warnings } = transform({
  filename: input,
  code: Buffer.from(source),
  targets: browserslistToTargets(["chrome 80", "safari 13"]),
});
for (const w of warnings) console.warn("CSS warning:", w.message, w.loc);
writeFileSync(output, code);
