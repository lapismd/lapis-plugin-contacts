# Contacts for Lapis

[![Contacts preview](https://github.com/lapismd/lapis-plugin-contacts/actions/workflows/ci.yml/badge.svg)](https://github.com/lapismd/lapis-plugin-contacts/actions/workflows/ci.yml)
[![Storybook Pages](https://github.com/lapismd/lapis-plugin-contacts/actions/workflows/publish-storybook-pages.yml/badge.svg)](https://github.com/lapismd/lapis-plugin-contacts/actions/workflows/publish-storybook-pages.yml)
[![Storybook](https://img.shields.io/badge/storybook-live-ff4785?logo=storybook&logoColor=white)](https://lapismd.github.io/lapis-plugin-contacts/)

`@lapis-notes/lapis-plugin-contacts` is the first-party external Contacts plugin for [Lapis](https://github.com/lapismd/lapis-notes). It keeps a directory of the people you work with and the replies you owe or are waiting for. Every person is one Markdown file in your vault, so your contacts stay plain text you own, can search and can edit anywhere.

The runtime plugin ID is `contacts`. Package version: `@lapis-notes/lapis-plugin-contacts@0.1.0`.

[![Contacts in the Lapis workspace](registry-assets/banner.preview.webp)](registry-assets/banner.full.webp)

<details>
<summary>More screenshots</summary>

[![Directory](registry-assets/gallery/directory.preview.webp)](registry-assets/gallery/directory.full.webp)

[![Contact editor](registry-assets/gallery/editor.preview.webp)](registry-assets/gallery/editor.full.webp)

[![Pending replies](registry-assets/gallery/replies.preview.webp)](registry-assets/gallery/replies.full.webp)

</details>

## Features

- **Directory** of everyone in your contacts folder, with search, groups, favourites and sorting by name, last contact, next due date or pending replies.
- **Follow-ups** that record who owes the reply, the topic and a due date. New follow-ups are due seven days after opening by default. The directory flags overdue replies and orders by what is due next.
- **Interaction log** recording the date, channel and a note for each contact, with the most recent contact shown on each profile.
- **Inline contact editor** that uses the same field layout as the CV form. Add emails, phones, URLs, addresses, birthdays and custom fields, and choose an avatar from an image, an image URL or an emoji.
- **Markdown editing** of the complete file in Lapis live preview or as raw source. Edits save back to the same vault file, and Cancel leaves it untouched.
- **Google People field names**, so a Google contact can be opened and kept in sync-ready form without losing fields the editor does not show.
- **Settings** for the contacts folder, reply interval, default list, sort order and the activity sidebar.
- **Responsive layout** that moves from three columns to a single column on narrow screens.

## Using Contacts

Run **Open contacts** from the command palette, or use the Contacts ribbon icon. Select a person to see their profile, pending replies and activity.

- Use **New contact** to create a file in the contacts folder. Use **Edit contact details** to change an existing one.
- Use **Log contact** to record a call, message or meeting.
- Use **Add follow-up** in the activity sidebar, choose who owes the reply, then pick Today or a date from the calendar.
- Use the source-code button on a profile to edit the Markdown file directly.
- Open the sidebar's **Groups** list, or the Groups icon when the sidebar is minimised, to filter by group.

Set the contacts folder and reply interval in **Settings → Contacts**. The folder defaults to `/contacts`, and changing it leaves existing files where they are.

## Contact files

Each contact is a single Markdown file under the contacts folder. YAML frontmatter holds the structured details, dated interactions and follow-ups. The note body is free Markdown.

```yaml
resourceName: contacts/41fb4e0d-b71b-48c4-a841-e7b5c79c9130
names:
  - givenName: Amara
    familyName: Okafor
organizations:
  - name: Fieldwork Studio
    title: Design director
    department: Research
emailAddresses:
  - { type: work, value: amara@example.org }
phoneNumbers:
  - { type: mobile, value: "+44 1632 960010" }
urls:
  - { type: portfolio, value: https://example.org/amara }
userDefined:
  - { key: Signal, value: amara.42 }
birthdays:
  - { date: { month: 2, day: 29 } }
tags: [studio/research]
```

- New contacts receive a permanent `contacts/<UUID>` identifier. A Google person opened as a contact keeps its `people/…` identifier, and a local contact can record its Google identity in `google.resourceName`. Renaming or moving the file preserves the identity and related-person links.
- Names, organisations, photos, birthdays, addresses, typed contact methods and custom key/value pairs use Google People field names. The editor retains unfamiliar fields, source metadata and etags.
- Interactions, follow-ups, groups, favourites, tags, address history, significant dates and related-contact references belong to Lapis. Legacy `name`, `role`, `organisation`, `email` and `phone` fields keep their original YAML until the corresponding field changes.

The distributed JSON Schema is available as `@lapis-notes/lapis-plugin-contacts/contact.schema.json` ([source](schemas/contact.schema.json)). Its root validates stored frontmatter, and the `#/definitions/form` subschema describes a form submission including the Markdown notes.

Google synchronisation is not implemented yet. See the [implementation handoff](spec/src/implementation-handoff.md) for what is built and what remains.

## Try it in Storybook

The package Storybook runs a real Lapis workspace that loads this plugin over an in-memory vault of fictional contacts. Open the [published Storybook](https://lapismd.github.io/lapis-plugin-contacts/), or run it locally.

```sh
pnpm install --frozen-lockfile
pnpm storybook
```

Then open one of the stories at <http://localhost:7047>:

- [Directory](http://localhost:7047/?path=/story/plugins-contacts-app-shell--directory)
- [Open profile](http://localhost:7047/?path=/story/plugins-contacts-app-shell--profile)
- [Inline contact editor](http://localhost:7047/?path=/story/plugins-contacts-app-shell--edit-contact)
- [Empty optional sections](http://localhost:7047/?path=/story/plugins-contacts-app-shell--empty-optional-sections)
- [Google contact and avatar](http://localhost:7047/?path=/story/plugins-contacts-app-shell--google-contact)
- [Narrow profile](http://localhost:7047/?path=/story/plugins-contacts-app-shell--narrow-profile)

Each story starts from the fictional files in `src/preview/vault/contacts` with the clock fixed to 5 December 2026. Reload to restore them. Every successful CI run also uploads the static `contacts-storybook` artifact.

## Development

Use Node 24 and pnpm 10.34.5. Published LapisMD dependencies resolve through npm semver ranges, so package manifests stay portable and contain no machine-specific paths.

```sh
pnpm install --frozen-lockfile
pnpm spec:check
pnpm check
pnpm test
pnpm build
pnpm publint
pnpm smoke:packed
pnpm exec playwright install chromium
pnpm test:storybook
pnpm build-storybook
```

Specification checks use mdBook. Requirements live under [`spec/src`](spec/src/index.md), and [the verification table](spec/src/verification.md) records the evidence for each one. Registry listing images are generated from package-owned stories with `pnpm registry:media:capture`.

## Credits

Styling follows the Lapis Tasks plugin. See [provenance](PROVENANCE.md).

## Licence

AGPL-3.0-or-later. See [LICENSE](LICENSE).
