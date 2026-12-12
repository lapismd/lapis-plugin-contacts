# Contacts

Requirements 001–013 and 019–022 cover the standalone scaffold and in-memory review. Requirements 014–017 cover the vault-backed installed plugin and are implemented in `src/lib`; 018 covers packaging (built, consumer install pending) and 023 Google sync. See the [implementation handoff](implementation-handoff.md) for the first test and the [verification matrix](verification.md) for current evidence.

## LPC-REQ-001 — Standalone preview

Dependency version-only changes and recognized lockfile refreshes MAY omit
canonical specification edits for every author. The validator MUST inspect
content against every parent; new or removed dependencies, scripts, package
contracts and implementation changes retain their mapped specification gates.
Manifests and lockfiles own current dependency versions. Functional checks and
release qualification remain required.

**Requirement.** The package MUST expose an inert first-party Contacts plugin while the frontend awaits review.

### Acceptance details

- Importing the runtime exposes the plugin class and its stable `contacts` ID.
- Preview fixtures and presentation dependencies stay outside the runtime entry point.
- The package is validated against registry Design Core 0.14 and API 0.8 with no local links, and its API peer range admits 0.6, 0.7 and 0.8.

## LPC-REQ-002 — Contact documents

**Requirement.** Each person MUST have one Markdown file in the configured vault folder.

### Acceptance details

- Switching away from the default `/contacts` folder leaves existing files in place.
- YAML frontmatter holds profile fields, interactions and follow-ups above the freeform Markdown body.
- Legacy scalar email and phone fields migrate to ordered lists when a user edits the corresponding contact methods.
- The latest dated interaction determines last contact, including when users enter older interactions later.

## LPC-REQ-003 — Independent follow-ups

**Requirement.** Contacts MUST track dated follow-ups separately for each person and direction.

### Acceptance details

- Each topic records who owes a reply, its opening date, deadline and optional resolution date.
- New topics use the configurable seven-calendar-day default or an explicit date.
- Display “Due today” on the deadline and elapsed calendar days overdue afterward.
- Closing a topic preserves other replies and the last-contact date.

## LPC-REQ-006 — Contact authoring

**Requirement.** Contact forms MUST use Design Core group chips and Markdown Composer, and the profile MUST offer in-place Mira source editing.

### Acceptance details

- The group field aligns with the other form fields and supports both existing and new names.
- The notes composer provides a rounded, theme-coloured editing surface without an inner focus ring and saves the body as Markdown.
- Saving valid raw Markdown refreshes the same contact at its original path.
- Invalid or stale drafts leave the stored file intact.

## LPC-REQ-005 — Sidebar navigation

**Requirement.** Desktop activity MUST open attached to the toolbar and support hiding and restoring the entire sidebar.

### Acceptance details

- Expanded navigation lists groups as filters and minimized navigation opens a keyboard-searchable Groups popover.
- Choosing a group filters the directory and dismisses any open picker.
- Mobile users can open activity from the toolbar and return to the profile.
- Hiding desktop activity gives its space to the canvas while preserving the current contact and independent navigation rail.

## LPC-REQ-004 — Directory review

**Requirement.** The package Storybook MUST present a responsive Contacts directory in Design Core AppShell and Column Canvas.

### Acceptance details

- Users can search and filter the directory, open a profile column, and inspect activity in the full-height right sidebar attached to the main toolbar outline.
- Closing a profile restores the directory selection context, keyboard focus and, once Column Canvas has re-widened the directory, its exact scroll position.
- Contact editing, logging and follow-ups operate on per-preview memory that resets on reload.
- Directory and profile scrollbars sit at their column borders while the contents retain their insets.

## LPC-REQ-007 — Profile header

**Requirement.** The profile MUST place its icon-only actions in the column header and group the contact's identity beside the avatar.

### Acceptance details

- The column title follows the selected contact’s name, with the profile name and subtitle beside the avatar and group tags below.
- The preview and detail form share icon controls for favourite, switching views and closing the profile, and switching views preserves the detail draft until Save or Cancel.
- The source-code icon opens live Markdown editing and the open book returns to the profile after saving valid edits.
- Discarding a draft returns to the profile without changing the stored file.

## LPC-REQ-008 — Directory and profile presentation

**Requirement.** Contact actions and details MUST retain consistent presentation across the directory, activity sidebar and profile.

### Acceptance details

- The page toolbar offers New contact, and the directory header vertically centers the list name on the left and the people count on the right, followed by a filter-and-sort control.
- Email and telephone links retain the surrounding text style at rest and on hover.
- Read-only Markdown notes use the full profile content width and its background, with zero bottom padding.
- Activity follow-up rows have inset rounded hover highlights, and timeline icons retain their square size as the rail narrows, while group tags take distinct theme tones for up to four groups.

## LPC-REQ-009 — Inline forms and optional contact details

**Requirement.** Contacts MUST support inline authoring with Design Core’s CV form controls.

### Acceptance details

- Create, edit and log forms keep Save and Cancel in a fixed column footer while their fields scroll.
- The CV form’s field rows and icon-labelled type chooser support adding, editing, reordering and removing labelled email addresses, phone numbers and HTTP(S) websites.
- Saving writes ordered `emailAddresses`, `phoneNumbers` and `urls` lists for the populated methods.
- Cancel restores the previous view and its stored values.

## LPC-REQ-010 — Directory search control

**Requirement.** Directory search MUST support clearing the query in place.

### Acceptance details

- Focusing the search input leaves its interior free of a focus ring.
- A trailing clear button appears only while the query contains text.
- Clearing returns focus to the input and restores the active filter’s results.

## LPC-REQ-011 — Contact input focus

**Requirement.** The contact detail editor MUST highlight the individual focused input.

### Acceptance details

- Focus on an email, phone, URL or label leaves neighbouring fields unhighlighted.
- The highlight extends beyond the input on both inline edges without shifting the text or field layout.

## LPC-REQ-012 — Markdown editing modes

**Requirement.** Contact Markdown editing MUST use the owning Lapis application's Markdown editor extensions.

### Acceptance details

- Editing starts in live preview and switching to or from true source mode retains the draft and its undo history.
- Both modes use inline fold controls and place block handles beside the line numbers when the document has no diagnostics.
- The editor receives the contact path and Contacts surface context in both modes.
- Both modes fill the column width with zero editor padding and no focus outline.

## LPC-REQ-013 — Follow-up disclosure

**Requirement.** Add follow-up MUST expand a form inside Pending replies.

### Acceptance details

- The profile and activity actions both reveal the form alongside existing follow-ups and contact details.
- The direction control shows both choices with “I owe a reply” initially selected.
- The due-date picker starts at the configured reply interval and offers Today, Tomorrow and a calendar.
- Save adds the reply and Cancel discards it, with either action collapsing the form.

## LPC-REQ-014 — Vault directory

**Requirement.** The installed directory MUST read its contacts from the configured folder in the owning App’s vault.

### Acceptance details

- The initial list includes valid Markdown contacts directly inside the configured folder.
- A malformed contact identifies the offending file while other valid contacts remain available.
- External creation, editing, renaming, moving and deletion update the directory and affected profile.
- Changing the configured folder refreshes the list and leaves existing files at their original paths.

## LPC-REQ-015 — Durable contact edits

**Requirement.** The installed plugin MUST persist each successful contact mutation to the corresponding Markdown file.

### Acceptance details

- Creating contacts with the same name produces distinct files, and editing an existing contact retains its path.
- Editing a profile field preserves untouched frontmatter, legacy contact methods, comments and notes.
- Profile edits, favourites, interaction logs and follow-up creation or resolution survive reopening the vault.
- A failed write or conflicting external edit preserves the on-disk content and leaves the user’s draft recoverable.

## LPC-REQ-016 — Settings and calendar dates

**Requirement.** The installed plugin MUST restore the configured contacts folder and reply interval across restarts and evaluate deadlines against the current local date.

### Acceptance details

- A fresh installation uses `/contacts` and a seven-calendar-day reply interval.
- The folder, reply interval, default list, sort order and activity-sidebar visibility are plugin settings, declared once as a declarative settings definition that renders in both the plugin settings tab and the workspace Settings view; the folder field offers vault-folder suggestions, the owning plugin persists valid changes and a rejected change shows as that field's error, and the Contacts view has no settings form of its own.
- Changing the default interval preserves the due dates of existing follow-ups.
- Advancing the local date refreshes last-contact and overdue labels when the directory is open or resumed.

## LPC-REQ-017 — Workspace and Markdown lifecycle

**Requirement.** Enabling Contacts MUST make the reviewed directory available from the owning Lapis workspace.

### Acceptance details

- Opening Contacts through its registered workspace action mounts the existing shell with the vault-backed store.
- The profile editor uses the host App’s registered Markdown extensions and the selected vault file in both editing modes.
- Saving valid Markdown refreshes the profile at its original path, and cancelling preserves the saved file.
- Disabling the plugin disposes its views, editors and subscriptions, and re-enabling it registers each action once.

## LPC-REQ-018 — Installable plugin

**Requirement.** The distributed package MUST load and open Contacts in a supported Lapis host using its public plugin entry point.

### Acceptance details

- The packed artifact includes the runtime view, styles and resolvable runtime dependencies, and `pnpm build` fails when any built module imports a bare specifier the manifest does not declare as shared, or a specifier that cannot be read statically.
- The first-party external manifest retains the `contacts` ID and defaults to disabled, and registry source metadata supplies matching 256 × 256 transparent address-book icons for light and dark themes.
- A clean consumer can install the package, type-check its public entry, enable it, open Contacts and reopen a saved contact after restart.
- Every push to `main` publishes the static package Storybook to GitHub Pages, and the README links the published Storybook beside its CI badges.

## LPC-REQ-019 — Extended contact profiles

**Requirement.** The form MUST support optional repeatable contact details, addresses, significant dates and related people.

### Acceptance details

- Optional sections use evenly spaced CV disclosure headings with dividers and inline Add actions aligned to the right at desktop widths, including when empty.
- The CV disclosure preserves draft contact details when collapsed and the chooser supports labelled custom text.
- Addresses accept optional start and end dates, and significant dates pair a label with a calendar date.
- The related-person picker searches existing contacts, excluding the current person and already selected contacts.

## LPC-REQ-020 — Native tags and contact schema

**Requirement.** The form MUST support native Lapis frontmatter tags and provide a machine-readable contact schema.

### Acceptance details

- A chip selector before Name suggests tags from the owning Lapis metadata index, including tags from other notes.
- Creating or selecting tags writes the native frontmatter tags list independently of contact groups.
- The package ships a JSON Schema covering contact frontmatter and the editor’s Markdown body.
- The schema accepts existing fixtures and newly saved contacts.

## LPC-REQ-021 — Google contact fields and identity

**Requirement.** Contact Markdown MUST support Google People fields alongside Lapis-owned history and keep a permanent resource name.

### Acceptance details

- Contact identity persists as a generated `contacts/<UUID>` for local and legacy files or as the original `people/…` for imported People records.
- The form and profile support structured names, typed contact methods, organisations with departments, structured addresses, birthdays with optional years, and custom key/value pairs.
- Related-person selection stores the permanent resource name and resolves existing vault-path references.
- Form saves merge independent changes to Google and Lapis fields and report competing edits without overwriting the saved contact.

## LPC-REQ-022 — Contact avatars

**Requirement.** Contact creation and editing MUST use the Design Core AvatarPicker.

### Acceptance details

- Users can choose an image, image URL or emoji, choose its backing colour, or remove the selected image.
- Saving the selected avatar in `photos` updates the directory, recently viewed list and profile with initials as the fallback.
- Cancel discards the avatar draft and retains the saved profile.

## LPC-REQ-023 — Google synchronization

**Requirement.** The Google sync adapter MUST reconcile People fields by remote identity while preserving Lapis-owned fields and contact history.

### Acceptance details

- Updates use the linked account, remote resource name and CONTACT source etag to detect conflicts.
- Field masks preserve omitted data and unedited sources during partial reads and writes.
- Repeated imports and updates preserve the local ID, related-person references, interactions, follow-ups, tags, groups, notes and address date ranges.
- Initial and incremental import, write-back and stale-etag refusal are accepted against the real People API by the opt-in live lane; photo upload and remote deletion are not synchronized.

## LPC-REQ-027 — Google reconciliation

**Requirement.** Contacts MUST reconcile a linked Google Person by merging only the Google-owned fields three ways against the last import, so Lapis-owned data cannot conflict or be lost.

### Acceptance details

- A contact links to a Person through `google.resourceName` and `google.account` while its local `resourceName` stays permanent.
- Google-owned fields are names, organizations, birthdays, photos, email addresses, phone numbers, URLs, custom fields and addresses; interactions, follow-ups, tags, groups, favourite, notes and related people are never merged.
- Non-overlapping edits merge automatically, a repeated import reports no change, and edits to the same lines return local, base and remote text for the three-way merge editor with the resolved text validated before it is written.
- A Person field outside the read mask keeps its local value, address date ranges stay on their entry when the remote address changes, a deleted Person is reported without touching the file, and a shared email address never links without a decision.

## LPC-REQ-028 — Google People import

**Requirement.** Contacts MUST import Google People connections through an injected authenticated transport, creating, merging and reporting contacts without writing on conflict.

### Acceptance details

- The client lists connections page by page with the sync token requested, and a stored token returns only changes.
- Rate limits and server errors retry with back-off that honours `Retry-After`, an expired sync token falls back to a full import, and other failures surface Google's status and message.
- A new Person creates one contact file, a linked Person merges through the reconciliation rules and a repeated import reports it unchanged.
- A conflict, an ambiguous shared email or a deleted Person is reported to the caller and leaves the vault and the stored snapshot untouched.

## LPC-REQ-029 — Google conflict review

**Requirement.** Contacts MUST let a person review each Google conflict in Design Core's three-way merge editor and write only the reviewed Google fields.

### Acceptance details

- The review shows Local, Resolved and Google panes for the Google-owned fields, starts from the last import and lists every contact with a conflict.
- Use local, Use Google or manual edits resolve a conflict, and Save resolution stays disabled until none remain open.
- Saving writes the contact only if its file is unchanged, keeps Lapis-owned fields, and advances the stored snapshot to the imported Google fields.
- A newer import replaces its conflict, a cleared conflict leaves the queue, and Review later keeps the file and snapshot untouched.

## LPC-REQ-030 — Google account linking

**Requirement.** Contacts MUST link a Google account only through the host's plugin OAuth service and import its contacts on request without holding credentials.

### Acceptance details

- Link, import, unlink and conflict review are commands, and a host without `plugin:oauth` reports that Google sign-in is unavailable instead of failing.
- The plugin stores only the host connection id, the account and the import state, and a second import started during one shares its result.
- Unlinking revokes the connection in the host, forgets the import state and clears pending conflicts.

## LPC-REQ-031 — Google write-back

**Requirement.** Contacts MUST send local edits to Google-owned fields to the linked Google contact only when the account was linked with edit permission, and MUST never overwrite a Google change it has not imported.

### Acceptance details

- Linking with edit permission requests the contacts scope; the default link stays read-only and never sends edits.
- An import is followed by an update of each linked contact whose Google fields differ from the last import, sending only the changed fields with the imported etag.
- When Google rejects the etag the contact is reported as stale, left unchanged locally and reconciled by the next import; contacts waiting for conflict review are not sent.

## LPC-REQ-032 — Google photos and groups on import

**Requirement.** Contacts MUST show a linked contact's Google photo and file it under the Lapis groups named like its Google contact groups, on import only.

### Acceptance details

- The imported photo is the person's own Google photo; Google's default silhouette is not shown.
- An import adds a Lapis group for each of the person's own Google contact groups and never removes or renames a Lapis group; system groups such as My Contacts are ignored.
- Neither photos nor groups are written back to Google.

## LPC-REQ-035 — Google settings

**Requirement.** Contacts settings MUST show the Google link and let a person link, import, review conflicts and unlink without the command palette, and MUST list imported people that need a decision.

### Acceptance details

- The Google group shows the linked account, whether edits are sent, a running import, the last import's counts and the number of conflicts, or says that the host provides no Google sign-in.
- Link, Link and allow edits, Import, Review conflicts and Unlink are actions that are disabled when they do not apply, report success or the failure message, and leave no token in the plugin.
- A person matching several contacts or deleted in Google is listed by name and path after an import, is not changed in the vault, and clears when the account is unlinked.

## LPC-REQ-024 — Workspace shell review

**Requirement.** The package Storybook MUST show Contacts inside the complete Lapis workspace shell, loaded through the plugin's public entry point.

### Acceptance details

- `Plugins/Contacts/Shell` boots a real Lapis App over an in-memory vault, enables `ContactsPlugin` as a first-party external plugin and renders the workspace shell with Explorer, tabs and the registered Contacts view.
- Opening a profile and changing a favourite writes the contact's Markdown file in that vault and preserves untouched frontmatter and notes.
- Files created or deleted in the vault appear in and leave the directory without reloading.
- Disabling and re-enabling the plugin leaves exactly one open command, and the embedded directory adds no second main landmark.

## LPC-REQ-025 — Registry screenshots

**Requirement.** The registry listing MUST use committed screenshots generated from package-owned stories of the full workspace shell.

### Acceptance details

- `registry.json` names a banner, an overview and gallery cards, each with alt text and a fixed `Plugins/Contacts/Registry Screenshots` story ID.
- Each story renders Contacts in the Lapis workspace shell with fictional review data and the fixed review date.
- `pnpm registry:media:capture` writes preview, full, light and dark WebP files under `registry-assets/`, and `pnpm registry:media:check` fails when any committed file is stale.
- Capturing never changes Visual Delta baselines.

## LPC-REQ-026 — Storybook specification

**Requirement.** The package Storybook MUST publish this specification beside the stories and MUST NOT run visual baseline comparison.

### Acceptance details

- The Docs addon renders the specification, verification matrix and implementation handoff under `Specification`.
- Tag and group chip fields in the contact form fill the field column, aligned with the other inputs.
- The Visual Delta addon runs read-only for registry capture only; no CI lane compares or writes baselines.

## LPC-REQ-033 — npm release

**Requirement.** After CI succeeds on `main`, the package MUST publish to the public npm registry through Changesets and GitHub Actions OIDC trusted publishing with provenance. Release package and runtime manifest version: `0.1.3`.

### Acceptance details

- Pending changesets open a “chore: version Contacts package” pull request that updates the package, manifest, changelog, README and this version declaration; otherwise the workflow publishes.
- The publish job runs only on `main` after every lane passes, never for pull requests, and uses the approval-gated `npm-production` environment with `id-token: write`; only after it succeeds, a separate read-only `notify-dependencies` job calls dependency-automation `notify.yml` without registry credentials, pinned in both `uses` and `automation-ref` to one commit whose repository allowlist includes Contacts.
- The verify job uploads the tarball it packs, and the publish job releases that tarball with provenance bound to `ci.yml` on `main`, never replacing an existing version with different bytes.
- The package installs into an empty consumer with its API peer through `pnpm smoke:packed`, and a clean consumer verifies the published version with signatures and publint after waiting at least five minutes for npm propagation, without republishing, before failing.

## LPC-REQ-034 — Plugin registry release

**Requirement.** A published, stable Contacts release MUST be submitted to the Lapis plugin registry as a deterministic signed `.lapis-plugin` archive, only from the exact commit that passed `verify`, and only after the same version is on npm.

### Acceptance details

- The submission runs trusted `main` workflow code and resolves the package-scoped tag `@lapis-notes/lapis-plugin-contacts@<version>` to a commit already merged into `main` whose `verify` check succeeded; prereleases, drafts and tags that differ from the package, manifest and `registry.json` versions are refused.
- The archive is staged from `dist` with `index.js` presented as the registry's `main.mjs`, the manifest entry path rewritten to match and nothing else changed, declaration files are left out and `pnpm registry:runtime:check` loads the archive signed with a disposable key.
- Signing and submission run only in the approval-gated `registry-production` environment with the pinned release key; a manual dry run verifies and prepares in `registry-verification` without signing, uploading or dispatching.
- The archive and its checksum are attached once and never replaced, and the `plugin_release` dispatch carries the coordinates read back from the published archive.
