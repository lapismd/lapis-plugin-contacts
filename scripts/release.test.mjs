import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  integrity,
  packageName,
  provenanceStatement,
  publicationDecision,
  registryWaitAttempts,
  registryWaitIntervalMs,
  repositoryId,
  repositoryOwnerId,
  validateCandidate,
  validateExistingRelease,
  validateIdentity,
  verifyPublishedArtifact,
  waitForRegistry,
} from "./release.mjs";

const pkg = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);
const manifest = JSON.parse(
  readFileSync(new URL("../manifest.json", import.meta.url), "utf8"),
);
const source = "a".repeat(40);
const bytes = Buffer.from("contacts-release");
const candidate = {
  schema: 1,
  installation: "frozen-registry",
  name: packageName,
  version: "0.1.0",
  source,
  tarball: "lapis-notes-lapis-plugin-contacts-0.1.0.tgz",
  integrity: integrity(bytes),
  size: bytes.length,
};

describe("Contacts npm release", () => {
  it("accepts the public package and runtime manifest", () => {
    expect(() => validateIdentity(pkg, manifest)).not.toThrow();
    expect(pkg.publishConfig.access).toBe("public");
    expect(pkg.files).toContain("manifest.json");
  });

  it("keeps the release version pins aligned with package.json", () => {
    const readme = readFileSync(
      new URL("../README.md", import.meta.url),
      "utf8",
    );
    const index = readFileSync(
      new URL("../spec/src/index.md", import.meta.url),
      "utf8",
    );
    expect(manifest.version).toBe(pkg.version);
    expect(readme).toContain(
      `Package version: \`@lapis-notes/lapis-plugin-contacts@${pkg.version}\`.`,
    );
    expect(index).toContain(
      `Release package and runtime manifest version: \`${pkg.version}\`.`,
    );
  });

  it("rejects a non-registry dependency or a different runtime id", () => {
    expect(() =>
      validateIdentity(
        { ...pkg, dependencies: { local: "link:../contacts" } },
        manifest,
      ),
    ).toThrow("Non-registry dependency");
    expect(() => validateIdentity(pkg, { ...manifest, id: "tasks" })).toThrow(
      "identity mismatch",
    );
  });

  it("publishes only a new version and refuses to replace different bytes", () => {
    expect(publicationDecision(null, candidate)).toBe("publish");
    expect(
      publicationDecision(
        { dist: { integrity: candidate.integrity } },
        candidate,
      ),
    ).toBe("skip-same");
    expect(
      publicationDecision({ dist: { integrity: "sha512-other" } }, candidate),
    ).toBe("skip-different");
    expect(() =>
      validateExistingRelease(
        candidate,
        { dist: { integrity: "sha512-other" } },
        null,
      ),
    ).toThrow("immutable version");
  });

  it("binds provenance to the Contacts main workflow and repository", () => {
    const env = {
      GITHUB_REPOSITORY: "lapismd/lapis-plugin-contacts",
      GITHUB_REF: "refs/heads/main",
      GITHUB_SHA: source,
      GITHUB_WORKFLOW_REF:
        "lapismd/lapis-plugin-contacts/.github/workflows/ci.yml@refs/heads/main",
      GITHUB_RUN_ID: "42",
      GITHUB_RUN_ATTEMPT: "1",
      GITHUB_REPOSITORY_ID: repositoryId,
      GITHUB_REPOSITORY_OWNER_ID: repositoryOwnerId,
      GITHUB_EVENT_NAME: "push",
    };
    const statement = provenanceStatement(candidate, env);
    expect(
      statement.predicate.buildDefinition.externalParameters.workflow,
    ).toEqual({
      repository: "https://github.com/lapismd/lapis-plugin-contacts",
      ref: "refs/heads/main",
      path: ".github/workflows/ci.yml",
    });
    expect(() =>
      provenanceStatement(candidate, {
        ...env,
        GITHUB_REPOSITORY: "lapismd/lapis-plugin-tasks",
      }),
    ).toThrow("exact qualified main workflow");
    expect(() => validateCandidate(candidate, source, bytes)).not.toThrow();
    expect(() => validateCandidate(candidate, "b".repeat(40), bytes)).toThrow(
      "checksum mismatch",
    );
  });

  it("requires a provenance attestation on the published registry artifact", () => {
    const metadata = {
      dist: {
        integrity: integrity(bytes),
        attestations: {
          provenance: { predicateType: "https://slsa.dev/provenance/v1" },
        },
      },
    };
    expect(verifyPublishedArtifact(metadata, bytes).integrity).toBe(
      metadata.dist.integrity,
    );
    expect(() =>
      verifyPublishedArtifact({ dist: { integrity: integrity(bytes) } }, bytes),
    ).toThrow("no provenance");
  });

  it("uploads the qualified artifact that the publish job downloads", () => {
    const workflow = readFileSync(
      new URL("../.github/workflows/ci.yml", import.meta.url),
      "utf8",
    );
    expect(workflow).toContain("run: pnpm release:prepare");
    expect(
      workflow.match(/name: contacts-npm-\$\{\{ github\.sha \}\}/g),
    ).toHaveLength(2);
    expect(workflow).toContain("environment: npm-production");
    expect(workflow).toContain("id-token: write");
  });

  it("notifies dependency consumers only after a successful publish", () => {
    const workflow = readFileSync(
      new URL("../.github/workflows/ci.yml", import.meta.url),
      "utf8",
    );
    const job = workflow.slice(workflow.indexOf("  notify-dependencies:"));
    expect(job).toContain("needs: [publish]");
    expect(job).toContain("always() && needs.publish.result == 'success'");
    expect(job).toMatch(
      /uses: lapismd\/dependency-automation\/\.github\/workflows\/notify\.yml@[0-9a-f]{40}/,
    );
    expect(job).toContain("source-sha: ${{ github.sha }}");
    expect(job).not.toContain("id-token");
  });

  it("pins notify to one dependency-automation commit that allowlists Contacts", () => {
    const workflow = readFileSync(
      new URL("../.github/workflows/ci.yml", import.meta.url),
      "utf8",
    );
    const job = workflow.slice(workflow.indexOf("  notify-dependencies:"));
    const uses = job.match(/notify\.yml@([0-9a-f]{40})/)?.[1];
    const ref = job.match(/automation-ref: ([0-9a-f]{40})/)?.[1];
    expect(uses).toBeDefined();
    expect(ref).toBe(uses);
    // Commits before 70235e2 ("Onboard Contacts to dependency automation")
    // reject Contacts with "Invalid notification source". This pin failed
    // the 0.1.1 and 0.1.2 release runs.
    expect(uses).not.toBe("1dabde27f674f92262a962d27efa2b50f0b59d34");
  });

  describe("npm propagation wait", () => {
    it("waits at least five minutes by default", () => {
      expect(
        (registryWaitAttempts - 1) * registryWaitIntervalMs,
      ).toBeGreaterThanOrEqual(5 * 60_000);
    });

    it("returns metadata once npm serves the version, without republishing", async () => {
      const metadata = { version: "0.1.0" };
      const lookup = vi
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValue(metadata);
      const sleep = vi.fn().mockResolvedValue(undefined);
      await expect(waitForRegistry(candidate, { lookup, sleep })).resolves.toBe(
        metadata,
      );
      expect(lookup).toHaveBeenCalledTimes(3);
      expect(sleep).toHaveBeenCalledTimes(2);
      expect(sleep).toHaveBeenCalledWith(registryWaitIntervalMs);
    });

    it("fails when the version never becomes downloadable", async () => {
      const lookup = vi.fn().mockResolvedValue(null);
      const sleep = vi.fn().mockResolvedValue(undefined);
      await expect(
        waitForRegistry(candidate, { lookup, sleep }),
      ).rejects.toThrow("not downloadable");
      expect(lookup).toHaveBeenCalledTimes(registryWaitAttempts);
      expect(sleep).toHaveBeenCalledTimes(registryWaitAttempts - 1);
    });

    it("rejects invalid wait settings", async () => {
      await expect(waitForRegistry(candidate, { attempts: 0 })).rejects.toThrow(
        "positive integer",
      );
      await expect(
        waitForRegistry(candidate, { intervalMs: -1 }),
      ).rejects.toThrow("non-negative");
    });
  });
});
