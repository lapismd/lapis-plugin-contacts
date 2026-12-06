// Packs the built package, installs the tarball into an empty consumer with its
// peer dependency, and checks that the installed copy is complete and consistent.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = process.cwd();
const run = (command, args, options = {}) =>
  execFileSync(command, args, { stdio: "inherit", ...options });
const pkg = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
const scratch = await mkdtemp(join(tmpdir(), "lapis-contacts-packed-"));
try {
  const packDir = join(scratch, "pack");
  const consumer = join(scratch, "consumer");
  run("mkdir", ["-p", packDir, consumer]);
  run("npm", ["pack", "--ignore-scripts", "--pack-destination", packDir], {
    cwd: root,
  });
  const tarball = join(
    packDir,
    `${pkg.name.replace(/^@/, "").replace("/", "-")}-${pkg.version}.tgz`,
  );
  await writeFile(
    join(consumer, "package.json"),
    JSON.stringify({ name: "contacts-packed-smoke", private: true }),
  );
  const peer = pkg.peerDependencies["@lapis-notes/api"].split("||").pop().trim();
  run(
    "npm",
    ["install", "--ignore-scripts", "--strict-peer-deps", tarball, `@lapis-notes/api@${peer}`],
    { cwd: consumer },
  );
  const installed = join(consumer, "node_modules", pkg.name);
  const manifest = JSON.parse(
    await readFile(join(installed, "manifest.json"), "utf8"),
  );
  if (manifest.id !== "contacts" || manifest.version !== pkg.version)
    throw Error("Installed manifest does not match the package");
  const targets = [];
  const collect = (value) => {
    if (typeof value === "string") targets.push(value);
    else if (value && typeof value === "object") Object.values(value).forEach(collect);
  };
  collect(pkg.exports);
  targets.push(pkg.types);
  for (const target of targets)
    if (!existsSync(join(installed, target)))
      throw Error(`Installed package is missing export target ${target}`);
  if (/\.(?:test|spec|stories)\./.test(await listFiles(installed)))
    throw Error("Installed package contains test or story files");
  run("node", [resolve(root, "scripts/check-runtime-imports.mjs")], {
    cwd: installed,
  });
  run("pnpm", ["exec", "publint", installed], { cwd: root });
  console.log(`Packed consumer smoke passed for ${pkg.name}@${pkg.version}`);
} finally {
  await rm(scratch, { recursive: true, force: true });
}

async function listFiles(directory) {
  return execFileSync("find", [directory, "-type", "f", "-not", "-path", "*/node_modules/*/node_modules/*"], {
    encoding: "utf8",
  });
}
