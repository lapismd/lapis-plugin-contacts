// Every bare import left in the built runtime must be a host module the manifest declares.
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { init, parse } from "es-module-lexer";

// Returns the number of modules checked; throws on the first undeclared or
// unreadable import. `modules` is a list of [file path, source text] pairs.
export async function checkRuntimeImports(modules, sharedDependencies) {
  const shared = new Set(sharedDependencies);
  await init;
  let checked = 0;
  for (const [file, source] of modules) {
    const [imports] = parse(source, file);
    checked++;
    for (const { specifier, type } of imports) {
      if (type === "import-meta") continue;
      if (typeof specifier !== "string")
        throw Error(`Runtime import in ${file} cannot be verified statically`);
      if (
        specifier.startsWith("./") ||
        specifier.startsWith("../") ||
        specifier.startsWith("/")
      )
        continue;
      if (!shared.has(specifier))
        throw Error(`Undeclared shared runtime import ${specifier} in ${file}`);
    }
  }
  return checked;
}

async function main(root = process.cwd()) {
  const manifest = JSON.parse(
    await readFile(join(root, "manifest.json"), "utf8"),
  );
  const modules = [];
  for (const entry of await readdir(join(root, "dist"), { recursive: true })) {
    if (!/\.m?js$/.test(entry)) continue;
    const file = join("dist", entry);
    modules.push([file, await readFile(join(root, file), "utf8")]);
  }
  if (modules.length === 0) throw Error("No built runtime modules in dist");
  const checked = await checkRuntimeImports(
    modules,
    manifest.lapis.runtime.entries.workspace.sharedDependencies,
  );
  console.log(`Runtime imports verified in ${checked} files.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
