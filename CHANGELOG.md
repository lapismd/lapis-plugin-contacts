# Changelog

## 0.1.3

### Patch Changes

- 1c7308e: Show the Google account in Contacts settings with link, import, conflict review and unlink actions, and list imported people that need a decision.

## 0.1.2

### Patch Changes

- 94cd105: Submit published Contacts releases to the Lapis plugin registry as signed installable archives.

## 0.1.1

### Patch Changes

- 56e1d81: Publish Contacts from main with Changesets and npm trusted publishing.

## 0.1.0

First release of the Contacts plugin. It is disabled by default.

- Markdown-first contact directory: one Markdown file per contact with YAML frontmatter, a published JSON Schema, a searchable list, profile, timeline, follow-ups and reply deadlines.
- Google contacts import through the host's plugin OAuth: link, import, unlink, three-way reconcile of Google-owned fields and review of conflicts in Design Core's merge editor. Lapis-owned data is never merged.
- Optional write-back of local edits to Google-owned fields, enabled only by linking with edit permission and guarded by the imported etag.
- Added light and dark address-book icons for the Contacts registry listing.
- Requires `@lapis-notes/api` 0.6.15 or later; Google linking needs a host that provides `plugin:oauth` (API 0.8).
