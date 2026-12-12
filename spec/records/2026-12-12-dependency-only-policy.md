# Dependency-only specification policy

The actual repository configuration rejected a version-only Spec Validator
0.2.1 to 0.2.2 transition without chapter changes. Enable the published 0.2.2
content classifier for every author. New dependency edges, script edits and
behavior remain protected; lockfiles and manifests own current versions.

The configuration probe checks the same manifest transition, a new dependency
and a changed script. Before enabling the policy, the version-only case fails;
after enabling it, the version-only case passes and both broader changes fail.
All four canonical check lanes pass: validation, the owning source/App boundary,
book build and spec-first. Changed policy/configuration documents are formatted.
No product behavior, dependency graph edge or release permission changes.
