# Lapis Contacts

A Markdown-first directory of people and pending replies for Lapis Notes. The first phase is available in the package Storybook for frontend review.

## Review the frontend

Use Node 24 and pnpm 10.34.5. Run `pnpm install --frozen-lockfile`, then `pnpm storybook`.

- [Directory](http://localhost:7047/?path=/story/plugins-contacts-app-shell--directory)
- [Open profile](http://localhost:7047/?path=/story/plugins-contacts-app-shell--profile)
- [Inline contact editor](http://localhost:7047/?path=/story/plugins-contacts-app-shell--edit-contact)
- [Narrow profile](http://localhost:7047/?path=/story/plugins-contacts-app-shell--narrow-profile)

Open a person, log a call, or track a reply. Each preview starts from fictional Markdown files under `src/preview/vault/contacts` with the review clock fixed to 5 December 2026. Reload the page to restore the fixtures. The expanded sidebar lists groups directly. The minimized Groups icon opens a searchable picker. New contact, Edit contact details, interaction logs and settings open in the detail column. Add follow-up expands a form under Pending replies. Choose who owes the reply, then pick Today, Tomorrow or a specific due date from the calendar. The contact editor uses the CV form’s field layout and type chooser. Use Add contact detail to choose Email, Phone or URL, then enter a value. Save applies the draft. Cancel returns to the previous view. The source-code icon opens the complete file in Lapis Markdown live preview. Use the mode toggle to switch to Markdown source while editing the same draft. The preview loads the released Markdown plugin against an in-memory snapshot of the review files. The open book saves valid edits and returns to the profile. Use the undo arrow to discard a draft. The right activity sidebar shares the toolbar outline. Its toolbar toggle hides or restores the full sidebar on desktop. Each successful CI run provides the static `contacts-storybook` artifact. Extract it and serve the directory with `python3 -m http.server 7047`.

## Documents and dates

Each contact is a single Markdown file under the configured folder, initially `/contacts`. YAML holds contact details, dated interactions and individual follow-ups. The note body is freeform Markdown. Follow-ups distinguish replies you owe from replies you are waiting for. A new follow-up is due seven calendar days after opening by default. Settings and individual due dates are editable in the preview.

### Contact details in frontmatter

Each list is optional and preserves the order of its entries.

```yaml
emails:
  - label: Work
    value: amara@example.org
phones:
  - label: Mobile
    value: "+44 1632 960010"
urls:
  - label: Portfolio
    value: https://example.org/amara
```

Existing `email` and `phone` strings load as unlabelled entries. Editing that list writes the new format. Removing its last entry omits the list.

## Verify

Run `pnpm spec:check`, `pnpm check`, `pnpm test`, `pnpm build` and `pnpm publint`. Specification checks use mdBook. Run `pnpm exec playwright install chromium`, `pnpm test:storybook` and `pnpm build-storybook` for the browser and static lanes.

The package exports an inactive plugin class. Vault persistence, host registration, and package release follow frontend review. See [provenance](PROVENANCE.md) for the Tasks styling source.
