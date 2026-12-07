import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const packageName = "@lapis-notes/lapis-plugin-contacts";
export const repositoryName = "lapismd/lapis-plugin-contacts";
export const repositoryId = "1484923596";
export const repositoryOwnerId = "311425888";
export const workflowPath = ".github/workflows/ci.yml";
const repository = `https://github.com/${repositoryName}`;
const workflowRef = `${repositoryName}/${workflowPath}@refs/heads/main`;
const workflowIdentity = `https://github.com/${repositoryName}/${workflowPath}@refs/heads/main`;

export const integrity = (bytes) =>
  "sha512-" + createHash("sha512").update(bytes).digest("base64");
const run = (command, args, options = {}) =>
  execFileSync(command, args, { stdio: "inherit", ...options });
const output = (command, args, options = {}) =>
  run(command, args, { encoding: "utf8", stdio: "pipe", ...options }).trim();
const json = async (path) => JSON.parse(await readFile(path, "utf8"));

export function validateIdentity(pkg, manifest) {
  if (
    pkg.name !== packageName ||
    pkg.private ||
    !/^\d+\.\d+\.\d+$/.test(pkg.version) ||
    pkg.version !== manifest.version ||
    manifest.id !== "contacts" ||
    manifest.distribution !== "first-party-external"
  )
    throw Error("Contacts public package/runtime manifest identity mismatch");
  for (const field of [
    "dependencies",
    "peerDependencies",
    "optionalDependencies",
  ])
    for (const [name, range] of Object.entries(pkg[field] ?? {}))
      if (
        !/^[~^\d*><=| ]/.test(range) ||
        /(?:file:|link:|workspace:|git|\/Users\/)/.test(range)
      )
        throw Error(`Non-registry dependency: ${name}`);
}

export function validateCandidate(candidate, source, bytes) {
  if (
    candidate.schema !== 1 ||
    candidate.installation !== "frozen-registry" ||
    candidate.name !== packageName ||
    !/^\d+\.\d+\.\d+$/.test(candidate.version) ||
    !/^[a-f0-9]{40}$/.test(candidate.source) ||
    candidate.source !== source ||
    basename(candidate.tarball) !== candidate.tarball ||
    !candidate.tarball.endsWith(".tgz") ||
    candidate.integrity !== integrity(bytes) ||
    candidate.size !== bytes.length
  )
    throw Error("Release candidate source, identity or checksum mismatch");
}

export function verifyRegistryIdentity(candidate, metadata, bytes) {
  if (
    metadata.name !== candidate.name ||
    metadata.version !== candidate.version ||
    metadata.dist?.integrity !== candidate.integrity ||
    integrity(bytes) !== candidate.integrity
  )
    throw Error("Published npm artifact differs from the qualified candidate");
  verifyPublishedArtifact(metadata, bytes);
}

export function publicationDecision(existing, candidate) {
  if (!existing) return "publish";
  return existing.dist?.integrity === candidate.integrity
    ? "skip-same"
    : "skip-different";
}

export function verifyPublishedArtifact(metadata, bytes) {
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (
    !metadata?.dist?.integrity ||
    integrity(bytes) !== metadata.dist.integrity
  )
    throw Error("Registry tarball does not match its published integrity");
  if (!metadata.dist.attestations?.provenance)
    throw Error("Published npm artifact has no provenance attestation");
  return { size: bytes.length, sha256, integrity: metadata.dist.integrity };
}

export function validateExistingRelease(candidate, existing, release) {
  if (existing && existing.dist?.integrity !== candidate.integrity)
    throw Error(
      "Existing npm version has different bytes; immutable version cannot be replaced",
    );
  if (release && !existing && release.targetCommitish !== candidate.source)
    throw Error("Existing GitHub release targets a different source");
}

export function provenanceStatement(candidate, env = process.env) {
  if (
    env.GITHUB_REPOSITORY !== repositoryName ||
    env.GITHUB_REF !== "refs/heads/main" ||
    env.GITHUB_SHA !== candidate.source ||
    env.GITHUB_WORKFLOW_REF !== workflowRef ||
    !/^\d+$/.test(env.GITHUB_RUN_ID ?? "") ||
    !/^\d+$/.test(env.GITHUB_RUN_ATTEMPT ?? "") ||
    env.GITHUB_REPOSITORY_ID !== repositoryId ||
    env.GITHUB_REPOSITORY_OWNER_ID !== repositoryOwnerId ||
    !["push", "workflow_dispatch"].includes(env.GITHUB_EVENT_NAME)
  )
    throw Error(
      "Provenance signing requires the exact qualified main workflow",
    );
  return {
    _type: "https://in-toto.io/Statement/v1",
    subject: [
      {
        name: `pkg:npm/${candidate.name.replace(/^@/, "%40")}@${candidate.version}`,
        digest: {
          sha512: Buffer.from(
            candidate.integrity.slice("sha512-".length),
            "base64",
          ).toString("hex"),
        },
      },
    ],
    predicateType: "https://slsa.dev/provenance/v1",
    predicate: {
      buildDefinition: {
        buildType:
          "https://slsa-framework.github.io/github-actions-buildtypes/workflow/v1",
        externalParameters: {
          workflow: {
            repository,
            ref: env.GITHUB_REF,
            path: workflowPath,
          },
        },
        internalParameters: {
          github: {
            event_name: env.GITHUB_EVENT_NAME,
            repository_id: env.GITHUB_REPOSITORY_ID,
            repository_owner_id: env.GITHUB_REPOSITORY_OWNER_ID,
          },
        },
        resolvedDependencies: [
          {
            uri: `git+${repository}@${env.GITHUB_REF}`,
            digest: { gitCommit: candidate.source },
          },
        ],
      },
      runDetails: {
        builder: { id: "https://github.com/actions/runner/github-hosted" },
        metadata: {
          invocationId: `${repository}/actions/runs/${env.GITHUB_RUN_ID}/attempts/${env.GITHUB_RUN_ATTEMPT}`,
        },
      },
    },
  };
}

export async function verifyProvenanceSigner(bundle) {
  const { verify } = await import("sigstore");
  const signer = await verify(bundle, {
    certificateIssuer: "https://token.actions.githubusercontent.com",
    certificateIdentityURI:
      "^https://github\\.com/lapismd/lapis-plugin-contacts/\\.github/workflows/ci\\.yml@refs/heads/main$",
  });
  if (
    signer?.identity?.extensions?.issuer !==
      "https://token.actions.githubusercontent.com" ||
    signer.identity.subjectAlternativeName !== workflowIdentity
  )
    throw Error(
      "Provenance signer does not match the qualified Contacts workflow",
    );
  return signer;
}

export async function attest(root = process.cwd()) {
  const { candidate } = await loadCandidate(root);
  const statement = provenanceStatement(candidate);
  const { attest: sign } = await import("sigstore");
  const bundle = await sign(
    Buffer.from(JSON.stringify(statement)),
    "application/vnd.in-toto+json",
  );
  await verifyProvenanceSigner(bundle);
  await writeFile(
    join(root, ".release/provenance.sigstore.json"),
    JSON.stringify(bundle, null, 2) + "\n",
  );
  await writeFile(
    join(root, ".release/provenance.statement.json"),
    JSON.stringify(statement, null, 2) + "\n",
  );
  console.log(
    `Verified CI provenance bundle for ${candidate.name}@${candidate.version}`,
  );
}

export async function version(root = process.cwd()) {
  run("pnpm", ["exec", "changeset", "version"], { cwd: root });
  const pkg = await json(join(root, "package.json"));
  const path = join(root, "manifest.json");
  const manifest = await json(path);
  manifest.version = pkg.version;
  validateIdentity(pkg, manifest);
  await writeFile(path, JSON.stringify(manifest, null, 2) + "\n");
  await writeVersionMarker(
    join(root, "spec/src/index.md"),
    /Release package and runtime manifest version: `\d+\.\d+\.\d+`\./,
    `Release package and runtime manifest version: \`${pkg.version}\`.`,
    "Canonical release version declaration",
  );
  await writeVersionMarker(
    join(root, "README.md"),
    /Package version: `@lapis-notes\/lapis-plugin-contacts@\d+\.\d+\.\d+`\./,
    `Package version: \`@lapis-notes/lapis-plugin-contacts@${pkg.version}\`.`,
    "README package version",
  );
  run("pnpm", ["install", "--lockfile-only", "--ignore-pnpmfile"], {
    cwd: root,
  });
}

async function writeVersionMarker(path, marker, replacement, label) {
  const text = await readFile(path, "utf8");
  await writeFile(path, replaceVersionMarker(text, marker, replacement, label));
}

function replaceVersionMarker(text, marker, replacement, label) {
  if (!marker.test(text)) throw Error(`${label} missing`);
  return text.replace(marker, replacement);
}

function sourceRevision(root) {
  const sha = process.env.GITHUB_SHA ?? "";
  if (/^[a-f0-9]{40}$/.test(sha)) return sha;
  return output(
    "jj",
    [
      "--ignore-working-copy",
      "log",
      "-r",
      "@",
      "--no-graph",
      "-T",
      "commit_id",
    ],
    { cwd: root },
  );
}

export async function prepare(root = process.cwd()) {
  if (process.env.LAPIS_CONTACTS_RELEASE_PREPARE !== "1")
    throw Error("Release preparation requires the governed CI package lane");
  const pkg = await json(join(root, "package.json"));
  validateIdentity(pkg, await json(join(root, "manifest.json")));
  for (const path of [
    "dist/index.js",
    "dist/styles.css",
    "dist/types/lib/index.d.ts",
    "manifest.json",
  ])
    if (!existsSync(join(root, path)))
      throw Error(`Release input missing: ${path}`);
  const directory = join(root, ".release");
  await rm(directory, { recursive: true, force: true });
  await mkdir(directory, { recursive: true });
  run("npm", ["pack", "--ignore-scripts", "--pack-destination", directory], {
    cwd: root,
  });
  const tarball = `lapis-notes-lapis-plugin-contacts-${pkg.version}.tgz`;
  const path = join(directory, tarball);
  const bytes = await readFile(path);
  const packed = JSON.parse(
    output("tar", ["-xOf", path, "package/package.json"]),
  );
  const manifest = JSON.parse(
    output("tar", ["-xOf", path, "package/manifest.json"]),
  );
  validateIdentity(packed, manifest);
  const files = output("tar", ["-tf", path]).split("\n");
  for (const file of files)
    if (
      !file.startsWith("package/") ||
      /(?:^|\/)(?:node_modules|\.env|\.git|\.local)(?:\/|$)/.test(file) ||
      /\.(?:test|spec|stories)\./.test(file)
    )
      throw Error(`Forbidden npm archive entry: ${file}`);
  const source = sourceRevision(root);
  const candidate = {
    schema: 1,
    installation: "frozen-registry",
    name: packageName,
    version: pkg.version,
    source,
    tarball,
    integrity: integrity(bytes),
    size: bytes.length,
    files,
  };
  validateCandidate(candidate, source, bytes);
  await writeFile(
    join(directory, "candidate.json"),
    JSON.stringify(candidate, null, 2) + "\n",
  );
  console.log(
    `Qualified npm candidate ${candidate.name}@${candidate.version}: ${candidate.integrity}`,
  );
}

async function loadCandidate(root) {
  const directory = join(root, ".release");
  const candidate = await json(join(directory, "candidate.json"));
  const path = join(directory, candidate.tarball);
  const bytes = await readFile(path);
  const source = /^[a-f0-9]{40}$/.test(process.env.GITHUB_SHA ?? "")
    ? process.env.GITHUB_SHA
    : output(
        "jj",
        [
          "--ignore-working-copy",
          "log",
          "-r",
          "@-",
          "--no-graph",
          "-T",
          "commit_id",
        ],
        { cwd: root },
      );
  validateCandidate(candidate, source, bytes);
  const pkg = await json(join(root, "package.json"));
  if (pkg.name !== candidate.name || pkg.version !== candidate.version)
    throw Error("Candidate does not match the checked-out package version");
  return { candidate, path };
}

async function registry(candidate) {
  const response = await fetch(
    `https://registry.npmjs.org/${encodeURIComponent(candidate.name)}/${candidate.version}`,
    {
      headers: { "Cache-Control": "no-cache" },
    },
  );
  if (response.status === 404) return null;
  if (!response.ok)
    throw Error(`npm metadata request failed: ${response.status}`);
  return response.json();
}

// npm can take minutes to serve a freshly published version; wait at least
// five minutes (61 lookups, 5 s apart) before declaring it missing.
export const registryWaitAttempts = 61;
export const registryWaitIntervalMs = 5_000;

export async function waitForRegistry(candidate, options = {}) {
  const attempts = options.attempts ?? registryWaitAttempts;
  const intervalMs = options.intervalMs ?? registryWaitIntervalMs;
  const lookup = options.lookup ?? registry;
  const sleep =
    options.sleep ??
    ((milliseconds) =>
      new Promise((resolve) => setTimeout(resolve, milliseconds)));
  if (!Number.isInteger(attempts) || attempts < 1)
    throw Error("Registry verification attempts must be a positive integer");
  if (!Number.isFinite(intervalMs) || intervalMs < 0)
    throw Error("Registry verification interval must be non-negative");
  for (let attempt = 0; attempt < attempts; attempt++) {
    const metadata = await lookup(candidate);
    if (metadata) return metadata;
    if (attempt + 1 < attempts) await sleep(intervalMs);
  }
  throw Error("Published npm version is not downloadable");
}

export async function verify(root = process.cwd(), options = {}) {
  const matchCandidate = options.matchCandidate !== false;
  const { candidate } = await loadCandidate(root);
  const metadata = await waitForRegistry(candidate, options.registryWait);
  const response = await fetch(metadata.dist?.tarball);
  if (!response.ok)
    throw Error(`npm archive request failed: ${response.status}`);
  const publishedBytes = Buffer.from(await response.arrayBuffer());
  const published = verifyPublishedArtifact(metadata, publishedBytes);
  console.log(
    `Registry artifact ${candidate.name}@${candidate.version}: ${published.size} bytes sha256 ${published.sha256}`,
  );
  if (matchCandidate)
    verifyRegistryIdentity(candidate, metadata, publishedBytes);
  const consumer = await mkdtemp(
    join(tmpdir(), "lapis-contacts-npm-consumer-"),
  );
  try {
    await writeFile(
      join(consumer, "package.json"),
      JSON.stringify({
        name: "contacts-clean-registry-acceptance",
        version: "0.0.0",
        private: true,
        dependencies: { [candidate.name]: candidate.version },
      }),
    );
    run(
      "npm",
      [
        "install",
        "--ignore-scripts",
        "--registry=https://registry.npmjs.org",
        "--strict-peer-deps",
      ],
      { cwd: consumer },
    );
    run(
      "npm",
      [
        "ci",
        "--ignore-scripts",
        "--registry=https://registry.npmjs.org",
        "--strict-peer-deps",
      ],
      { cwd: consumer },
    );
    run("npm", ["audit", "signatures"], { cwd: consumer });
    run(
      "pnpm",
      ["exec", "publint", join(consumer, "node_modules", candidate.name)],
      { cwd: root },
    );
    await writeFile(
      join(root, ".release/registry-receipt.json"),
      JSON.stringify(
        {
          schema: 1,
          name: candidate.name,
          version: candidate.version,
          source: candidate.source,
          integrity: candidate.integrity,
          tarball: metadata.dist.tarball,
          attestations: metadata.dist.attestations,
          signatures: metadata.dist.signatures,
          verified: new Date().toISOString(),
          cleanConsumer:
            "npm install, frozen npm ci, strict peers, audit signatures and publint",
        },
        null,
        2,
      ) + "\n",
    );
  } finally {
    await rm(consumer, { recursive: true, force: true });
  }
  console.log(`Registry verified ${candidate.name}@${candidate.version}`);
  return candidate;
}

export async function publish(root = process.cwd()) {
  if (
    process.env.LAPIS_CONTACTS_RELEASE_APPROVED !== "1" ||
    process.env.GITHUB_REF !== "refs/heads/main"
  )
    throw Error(
      "Publication requires the approved main-source release workflow",
    );
  const { candidate, path } = await loadCandidate(root);
  const existing = await registry(candidate);
  const tag = `${candidate.name}@${candidate.version}`;
  let release;
  try {
    release = JSON.parse(
      output("gh", [
        "release",
        "view",
        tag,
        "--repo",
        repositoryName,
        "--json",
        "targetCommitish",
      ]),
    );
  } catch (error) {
    if (!String(error.stderr ?? "").includes("release not found")) throw error;
  }
  const decision = publicationDecision(existing, candidate);
  if (decision === "publish") {
    validateExistingRelease(candidate, existing, release);
    run(
      "npm",
      [
        "publish",
        path,
        "--access=public",
        "--provenance-file",
        join(root, ".release/provenance.sigstore.json"),
        "--tag=latest",
        "--ignore-scripts",
      ],
      { cwd: root },
    );
  } else
    console.log(`Skipping ${tag}; npm already has this version (${decision}).`);
  await verify(root, { matchCandidate: decision !== "skip-different" });
  if (decision === "skip-different") {
    console.log(
      `Leaving ${tag} unchanged; local candidate bytes differ from the published tarball.`,
    );
    return candidate;
  }
  if (release)
    console.log(
      `Existing release remains at ${release.targetCommitish}; current qualified artifact has identical npm bytes.`,
    );
  if (!release)
    run(
      "gh",
      [
        "release",
        "create",
        tag,
        path,
        join(root, ".release/candidate.json"),
        join(root, ".release/registry-receipt.json"),
        "--repo",
        repositoryName,
        "--target",
        candidate.source,
        "--title",
        tag,
        "--generate-notes",
      ],
      { cwd: root },
    );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const commands = { version, prepare, attest, publish, verify };
  const command = commands[process.argv[2]];
  if (!command || process.argv.length !== 3)
    throw Error("Usage: release.mjs version|prepare|attest|publish|verify");
  await command();
}
