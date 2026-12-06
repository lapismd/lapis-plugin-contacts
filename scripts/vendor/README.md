# Pinned distribution tooling

`lapis-plugins/` holds unmodified Apache-2.0 files from the first-party plugin
archive tooling: the registry image compositor and its licence. `provenance.json`
records the source commit and SHA-256 of each file, copied from the snapshot the
Tasks plugin pins. Update them in their upstream owner first, then refresh this
copy and run `pnpm registry:media:check`. Do not patch the snapshot.
