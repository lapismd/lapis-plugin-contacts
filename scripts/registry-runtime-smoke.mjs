import { generateKeyPairSync } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { init, parse } from "es-module-lexer";
import { pluginHostModuleRegistry } from "@lapis-notes/api/plugin-host-modules";
import { signRegistryRelease } from "./registry-release.mjs";
import { verifyPluginBundle } from "./vendor/lapis-plugins/scripts/lib/verify-plugin-release.mjs";

// Qualifies the archive that registry:prepare staged. A disposable key signs it,
// so this never grants production release trust.
export async function qualifyArchive({ files, releaseManifest }) {
  await init;
  const shared = new Set(
    releaseManifest.runtime.entries.workspace.sharedDependencies,
  );
  for (const name of shared) {
    const host = pluginHostModuleRegistry[name];
    if (!host?.public || !host.platforms.includes("web"))
      throw Error(`Unavailable public host module: ${name}`);
  }
  const javascript = [...files].filter(
    ([path]) => path.endsWith(".js") || path.endsWith(".mjs"),
  );
  for (const [path, bytes] of javascript) {
    const [imports] = parse(bytes.toString("utf8"));
    for (const { specifier, type } of imports) {
      if (type === "import-meta") continue;
      if (specifier === undefined)
        throw Error(`${path} has a dynamic import that cannot be verified`);
      if (specifier.startsWith("./") || specifier.startsWith("../")) {
        const target = new URL(specifier, `file:///${path}`).pathname.slice(1);
        if (!files.has(target))
          throw Error(`${path} imports ${specifier}, which the archive lacks`);
      } else if (!shared.has(specifier)) {
        throw Error(`${path} imports undeclared module ${specifier}`);
      }
    }
  }
  const [, exports] = parse(files.get("main.mjs").toString("utf8"));
  if (!exports.some((e) => (e.name ?? e.n) === "default"))
    throw Error("main.mjs has no default plugin export");
  return { modules: javascript.length, shared: shared.size };
}

async function main() {
  const work = await mkdtemp(join(tmpdir(), "contacts-archive-smoke-"));
  try {
    await mkdir(join(work, ".release"));
    await cp(".release/registry", join(work, ".release/registry"), {
      recursive: true,
    });
    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    const key = join(work, "acceptance-key.pem");
    await writeFile(key, privateKey.export({ type: "pkcs8", format: "pem" }));
    const request = await signRegistryRelease({
      root: work,
      privateKeyFile: key,
      keyId: "acceptance-only",
      production: false,
    });
    const bundleBytes = await readFile(
      join(work, ".release/registry", request.assetName),
    );
    const result = await qualifyArchive(
      verifyPluginBundle({ bundleBytes, publicKey }),
    );
    console.log(
      `Archive verified: ${result.modules} modules, ${result.shared} declared host modules.`,
    );
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
if (process.argv[1]?.endsWith("registry-runtime-smoke.mjs")) await main();
