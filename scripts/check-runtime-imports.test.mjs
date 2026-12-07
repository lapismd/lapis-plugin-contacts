import { describe, expect, it } from "vitest";
import { checkRuntimeImports } from "./check-runtime-imports.mjs";

const shared = ["react", "@lapis-notes/api"];

describe("built runtime import check", () => {
  it("accepts declared host modules, relative chunks and import.meta", async () => {
    await expect(
      checkRuntimeImports(
        [
          [
            "dist/index.js",
            `import React from "react";
import { Plugin } from "@lapis-notes/api";
import "./chunk.js";
export * from "../shared.js";
const lazy = () => import("./lazy.js");
console.log(import.meta.url);`,
          ],
          ["dist/chunk.js", "export const x = 1;"],
        ],
        shared,
      ),
    ).resolves.toBe(2);
  });

  it.each([
    ["static", `import { z } from "zod";`],
    ["re-export", `export * from "lodash";`],
    ["side-effect", `import "left-pad";`],
    ["dynamic", `const m = () => import("chart.js");`],
  ])("rejects an undeclared %s bare import", async (_kind, source) => {
    await expect(
      checkRuntimeImports([["dist/index.js", source]], shared),
    ).rejects.toThrow(
      /Undeclared shared runtime import \S+ in dist\/index\.js/,
    );
  });

  it("rejects a dynamic import it cannot read statically", async () => {
    await expect(
      checkRuntimeImports(
        [["dist/index.js", "const load = (name) => import(name);"]],
        shared,
      ),
    ).rejects.toThrow("cannot be verified statically");
  });
});
