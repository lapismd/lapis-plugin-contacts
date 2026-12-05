import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
const visit = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? visit(path.join(dir, e.name)) : [path.join(dir, e.name)],
  );
const forbidden =
  /(?:globalThis|window)\s*(?:\?*\.\s*app\b|\[\s*["']app["']\s*\])/;
const bad = [...visit("src"), ...visit(".storybook")].filter(
  (f) =>
    /\.(svelte|[cm]?[jt]sx?)$/.test(f) &&
    forbidden.test(readFileSync(f, "utf8")),
);
if (bad.length) throw Error("Ambient App access in " + bad.join(", "));
