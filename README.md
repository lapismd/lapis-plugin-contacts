# Lapis Contacts

A Markdown-first directory of people and pending replies for Lapis Notes. The first phase is available in the package Storybook for frontend review.

## Review the frontend

Use Node 24 and pnpm 10.34.5. Run `pnpm install --frozen-lockfile`, then `pnpm storybook`.

- [Directory](http://localhost:7047/?path=/story/plugins-contacts-app-shell--directory)
- [Open profile](http://localhost:7047/?path=/story/plugins-contacts-app-shell--profile)
- [Inline contact editor](http://localhost:7047/?path=/story/plugins-contacts-app-shell--edit-contact)
- [Empty optional sections](http://localhost:7047/?path=/story/plugins-contacts-app-shell--empty-optional-sections)
- [Google contact and avatar](http://localhost:7047/?path=/story/plugins-contacts-app-shell--google-contact)
- [Narrow profile](http://localhost:7047/?path=/story/plugins-contacts-app-shell--narrow-profile)

Open a person, log a call, or track a reply. Each preview starts from fictional Markdown files under `src/preview/vault/contacts` with the review clock fixed to 5 December 2026. Reload the page to restore the fixtures. The expanded sidebar lists groups directly. The minimized Groups icon opens a searchable picker. New contact, Edit contact details, interaction logs and settings open in the detail column. Add follow-up expands a form under Pending replies. Choose who owes the reply, then pick Today, Tomorrow or a specific due date from the calendar. The contact editor uses the CV form’s field layout and type chooser. Use Add contact detail to choose Email, Phone, URL or Custom field. Each optional section has a full-width Add button. The avatar picker accepts an image, image URL or emoji. Save applies the draft. Cancel returns to the previous view. The source-code icon opens the complete file in Lapis Markdown live preview. Use the mode toggle to switch to Markdown source while editing the same draft. The preview loads the released Markdown plugin against an in-memory snapshot of the review files. The open book saves valid edits and returns to the profile. Use the undo arrow to discard a draft. The right activity sidebar shares the toolbar outline. Its toolbar toggle hides or restores the full sidebar on desktop. Each successful CI run provides the static `contacts-storybook` artifact. Extract it and serve the directory with `python3 -m http.server 7047`.

## Documents and dates

Each contact is a single Markdown file under the configured folder, initially `/contacts`. YAML holds contact details, dated interactions and individual follow-ups. The note body is freeform Markdown. Follow-ups distinguish replies you owe from replies you are waiting for. A new follow-up is due seven calendar days after opening by default. Settings and individual due dates are editable in the preview.

### Contact schema and Google People fields

The distributed JSON Schema is available at `@lapis-notes/lapis-plugin-contacts/contact.schema.json`. Its root validates stored YAML frontmatter. The `#/definitions/form` subschema describes a form submission, including the Markdown notes. [Contact schema](schemas/contact.schema.json)

New contacts receive a permanent `contacts/<UUID>` identifier. A Google Person opened as a contact keeps its `people/…` identifier. A locally created contact can later record its Google identity in `google.resourceName`. A name or file move preserves the local identity and its related-person links.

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
addresses:
  - {
      type: home,
      streetAddress: 12 Grove Road,
      city: Bristol,
      start: "2024-07-01",
    }
birthdays:
  - { date: { month: 2, day: 29 } }
tags: [studio/research]
```

Google names, organisations, photos, birthdays, addresses, typed contact methods and custom key/value pairs use People field names. The form retains unfamiliar fields, source metadata and etags when editing a contact. Existing files acquire their stable ID once. Legacy name, role, organisation, email and phone fields keep their original YAML until the corresponding field changes. [Reference schema](https://github.com/api-evangelist/google-contacts/blob/main/json-schema/contacts.json) · [People API Person](https://developers.google.com/people/api/rest/v1/people#Person)

Interactions, follow-ups, groups, favourites, tags, address history, significant dates and related-contact references belong to Lapis. The Markdown body holds the notes. Google synchronization and vault persistence are pending. [Implementation handoff](spec/src/implementation-handoff.md)

## Verify

Run `pnpm spec:check`, `pnpm check`, `pnpm test`, `pnpm build` and `pnpm publint`. Specification checks use mdBook. Run `pnpm exec playwright install chromium`, `pnpm test:storybook` and `pnpm build-storybook` for the browser and static lanes.

The package exports an inactive plugin class. Vault persistence, host registration, and package release follow frontend review. See [provenance](PROVENANCE.md) for the Tasks styling source.
