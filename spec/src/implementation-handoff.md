# Implementation handoff

**Runtime wiring has started.** `ContactsPlugin` registers the Contacts view, open command, ribbon icon and settings tab, and `VaultContacts` reads and writes the configured vault folder. Run `pnpm storybook` to review the frontend on port 7047. The preview was merged at `8cb6ea61`. Its CI run passed the model tests, Storybook interactions and accessibility checks, package checks and static preview smoke. [Preview PR](https://github.com/lapismd/lapis-plugin-contacts/pull/5) · [CI run](https://github.com/lapismd/lapis-plugin-contacts/actions/runs/47559846337)

## Where the preview ends

| Entry point                                                                          | What works today                                                                                                                                                                              |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/index.ts` and `manifest.json`                                               | The exported class and disabled-by-default manifest identify the plugin as `contacts`. Its `onload()` is empty.                                                                               |
| `src/contacts/model.ts` and `contact-methods.ts`                                     | The parser, serializer, date helpers and labelled contact methods work. `ContactsStore` currently takes its synchronous contract from `MemoryContacts`, which writes to a map.                |
| `src/contacts/ContactsShell.svelte`, `ContactForm.svelte` and `ProfileColumn.svelte` | The shell and editors already drive the directory, groups, profile and follow-ups. Callers currently treat a returned store mutation as a completed save.                                     |
| `src/preview/Review.svelte`, `fixtures.ts` and `markdown-session.ts`                 | Each story owns sample files and a fixed clock. Markdown editing loads the real Markdown plugin on a temporary App built from a snapshot of those files. Reloading the story resets the data. |

The Contact details type chooser uses Design Core’s `AddSectionChooser`. Its published options accept `value` and `label`. Icons for these choices are pending a public option-icon or rendering slot in Design Core.

The registry artwork is ready. The light and dark PNGs under `registry-assets/` are referenced by `appearance.logo.images` in [the registry source metadata](../../registry.json). Registry intake reads them from the plugin's release revision. Add the versioned release notes to `CHANGELOG.md` when preparing the first release.

## First implementation slice after approval

Start with a vault-backed store test beside `src/contacts/model.test.ts`. Seed a disposable Lapis vault with `contacts/ada.md` and a Markdown file outside that folder. Open the directory, edit Ada’s role, then discard the store instance and reopen the same vault. Assert that only Ada is listed, the role survives and both the original notes and the outside file are intact. Run the new test with `pnpm test` alongside the existing Markdown model cases.

## Work remaining

1. **Read and write real files (014–015).** Reuse `readContact`, `writeContact` and the frontmatter-preserving update logic in `MemoryContacts.put`. Give the store a way to notify the shell about external changes. Await vault operations before closing an editor or updating success state. Exercise a name collision, a malformed file, an external change during editing and a failed write. Apply the same persistence checks to favourites, interaction logs, both reply directions and resolution.
2. **Persist settings and supply the clock (016).** Provide the folder and interval as plugin settings; the view no longer has its own settings form. Reopen with a custom folder and interval, log a backdated interaction, then advance a test clock across a deadline. Check the latest interaction, both reply queues and the overdue day count. Keep the fixed review date in the Storybook fixture.
3. **Connect the workspace and editor (017).** Register the view and open action from `ContactsPlugin.onload()`. The sibling Tasks plugin’s `src/lib/tasks-plugin.ts` shows how a view receives its owning leaf and settings. Mount `ContactsShell` and provide an `openMarkdownSession` that borrows the host App. Its disposer releases only Contacts-owned resources. Supply the form’s tag suggestions from the host metadata cache and resolve related people by stable resource name with a legacy vault-path fallback. Qualify writes against the shipped contact schema, including custom fields, address history and significant dates. Reuse `ContactMarkdownEditor.svelte` for live preview and source. Exercise save, cancel, conflict and plugin disable/re-enable through the workspace entry point.
4. **Package and qualify the plugin (018).** The current `tsconfig.build.json` compiles the inert entry point. Include the Svelte view and its assets in the package and account for the UI libraries and YAML parser currently listed as development dependencies. Install the packed artifact in a clean Lapis consumer, enable Contacts and repeat the first workflow through the UI. Run the existing package and Storybook checks alongside this acceptance. When release is authorized, publish through the chosen first-party distribution route. Verify the released npm version through a normal semver range in the target host and record the package version, installation route and host version tested.

Record progress against each requirement in the [verification matrix](verification.md). Keep the in-memory stories available for frontend regression checks as vault-backed coverage lands.

## Google adapter pending implementation (023)

The preview uses Google People field names and preserves unknown Person and field-level metadata. The JSON Schema ships with the package. The in-memory editor checks field conflicts against the opened contact and preserves independent updates. The remote adapter, authentication and vault-backed migration still need implementation.

On first vault access, persist a missing resource name with a compare-and-write operation. Link a local `contacts/<UUID>` to the returned `people/…` through `google.resourceName`. Retain the local ID when syncing, moving the file or renaming the contact. Scope remote IDs to the authenticated account. Keep OAuth credentials in the host credential service.

For the first adapter test, start from Clara’s Google-shaped fixture, add a local interaction, change her work telephone number remotely, then reconcile twice. Assert one contact, one interaction, the new number, the same local identity, and retained source metadata. Repeat with conflicting edits to the same phone list and a missing field in the remote read mask. Preserve address history attached to an entry when remote addresses change. Resolve ambiguous matches explicitly.

Keep Google `metadata.sources` and their etags for update requests. Define how to map contact-group memberships, People events and relations to the local fields. Use the People photo methods for uploads and removals. Local emoji and uploaded image data URLs need conversion before upload. Implement incremental sync tokens, remote deletion and account unlinking once the identity and conflict tests pass. [Person resource](https://developers.google.com/people/api/rest/v1/people#Person) · [Update contact](https://developers.google.com/people/api/rest/v1/people/updateContact)

## Packaging status

`pnpm build` type-checks, emits declarations to `dist/types` and bundles the runtime view, styles and non-host dependencies into `dist/index.js` with Vite. `manifest.json` declares the host modules the bundle leaves external under `lapis.runtime`. The bundle is about 5 MB because the profile's Markdown reader brings in Mira's language grammars. Trim that before the first release if the registry enforces a size budget. A clean-consumer install and restart smoke remains outstanding for LPC-REQ-018.
