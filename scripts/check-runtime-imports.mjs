// Every bare import left in the built runtime must be a host module the manifest declares.
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { init, parse } from "es-module-lexer";

const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
const shared = new Set(
  manifest.lapis.runtime.entries.workspace.sharedDependencies,
);
await init;
let checked = 0;
for (const entry of await readdir("dist")) {
  if (!/\.m?js$/.test(entry)) continue;
  const file = join("dist", entry);
  const [imports] = parse(await readFile(file, "utf8"));
  checked++;
  for (const { n } of imports)
    if (n && !n.startsWith(".") && !n.startsWith("/") && !shared.has(n))
      throw Error(`Undeclared shared runtime import ${n} in ${file}`);
}
console.log(`Runtime imports verified in ${checked} files.`);
