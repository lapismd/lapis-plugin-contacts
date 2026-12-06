// Packs the plugin, installs the tarball into an empty project with registry
// peers, and proves the public entry points resolve and type-check there.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);
const run = (command, args, cwd) =>
  execFileSync(command, args, { cwd, stdio: "inherit" });

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "contacts-packed-"));
const packs = path.join(temp, "packs");
const consumer = path.join(temp, "consumer");
fs.mkdirSync(packs);
fs.mkdirSync(consumer);

execFileSync("pnpm", ["pack", "--pack-destination", packs], {
  cwd: root,
  stdio: "pipe",
});
const tarball = fs.readdirSync(packs).find((file) => file.endsWith(".tgz"));
if (!tarball) throw new Error("pnpm pack did not create an archive");

const api = pkg.devDependencies["@lapis-notes/api"];
fs.writeFileSync(
  path.join(consumer, "package.json"),
  JSON.stringify(
    {
      name: "contacts-packed-consumer-smoke",
      private: true,
      type: "module",
      dependencies: {
        [pkg.name]: "file:" + path.join(packs, tarball),
        "@lapis-notes/api": api,
      },
      devDependencies: { typescript: pkg.devDependencies.typescript },
    },
    null,
    2,
  ),
);
fs.writeFileSync(
  path.join(consumer, "tsconfig.json"),
  JSON.stringify({
    compilerOptions: {
      module: "ESNext",
      moduleResolution: "Bundler",
      target: "ESNext",
      strict: true,
      skipLibCheck: true,
      noEmit: true,
    },
    include: ["consumer.ts"],
  }),
);
fs.writeFileSync(
  path.join(consumer, "consumer.ts"),
  [
    'import ContactsPlugin, { CONTACTS_PLUGIN_ID, migrateContactsData } from "' +
      pkg.name +
      '";',
    'import type { App } from "@lapis-notes/api";',
    "const create: new (app: App) => ContactsPlugin = ContactsPlugin;",
    "void create;",
    'const id: "contacts" = CONTACTS_PLUGIN_ID as "contacts";',
    "void id;",
    "void migrateContactsData(null);",
  ].join("\n"),
);

run("pnpm", ["install", "--ignore-workspace", "--ignore-scripts"], consumer);
run("pnpm", ["exec", "tsc", "-p", "tsconfig.json"], consumer);

const installed = path.join(consumer, "node_modules", ...pkg.name.split("/"));
const manifest = JSON.parse(
  fs.readFileSync(path.join(installed, "manifest.json"), "utf8"),
);
if (manifest.id !== "contacts" || manifest.enabledByDefault !== false)
  throw new Error("The packed manifest must keep ID contacts and default off.");
for (const file of [
  "dist/index.js",
  "dist/styles.css",
  "schemas/contact.schema.json",
])
  if (!fs.existsSync(path.join(installed, file)))
    throw new Error("The packed artifact is missing " + file);
console.log("Packed consumer passed in " + temp);
