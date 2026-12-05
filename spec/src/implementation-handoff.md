# Implementation handoff

**Frontend approval is pending.** Run `pnpm storybook` and review the Directory story on port 7047 before starting runtime wiring. The preview was merged at `8cb6ea61`. Its CI run passed the model tests, Storybook interactions and accessibility checks, package checks and static preview smoke. [Preview PR](https://github.com/lapismd/lapis-plugin-contacts/pull/5) · [CI run](https://github.com/lapismd/lapis-plugin-contacts/actions/runs/47559846337)

## Where the preview ends

| Entry point                                                                          | What works today                                                                                                                                                                              |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/index.ts` and `manifest.json`                                               | The exported class and disabled-by-default manifest identify the plugin as `contacts`. Its `onload()` is empty.                                                                               |
| `src/contacts/model.ts` and `contact-methods.ts`                                     | The parser, serializer, date helpers and labelled contact methods work. `ContactsStore` currently takes its synchronous contract from `MemoryContacts`, which writes to a map.                |
| `src/contacts/ContactsShell.svelte`, `ContactForm.svelte` and `ProfileColumn.svelte` | The shell and editors already drive the directory, groups, profile, settings and follow-ups. Callers currently treat a returned store mutation as a completed save.                           |
| `src/preview/Review.svelte`, `fixtures.ts` and `markdown-session.ts`                 | Each story owns sample files and a fixed clock. Markdown editing loads the real Markdown plugin on a temporary App built from a snapshot of those files. Reloading the story resets the data. |

## First implementation slice after approval

Start with a vault-backed store test beside `src/contacts/model.test.ts`. Seed a disposable Lapis vault with `contacts/ada.md` and a Markdown file outside that folder. Open the directory, edit Ada’s role, then discard the store instance and reopen the same vault. Assert that only Ada is listed, the role survives and both the original notes and the outside file are intact. Run the new test with `pnpm test` alongside the existing Markdown model cases.

## Work remaining

1. **Read and write real files (014–015).** Reuse `readContact`, `writeContact` and the frontmatter-preserving update logic in `MemoryContacts.put`. Give the store a way to notify the shell about external changes. Await vault operations before closing an editor or updating success state. Exercise a name collision, a malformed file, an external change during editing and a failed write. Apply the same persistence checks to favourites, interaction logs, both reply directions and resolution.
2. **Persist settings and supply the clock (016).** Route the existing folder and interval controls through plugin settings. Reopen with a custom folder and interval, log a backdated interaction, then advance a test clock across a deadline. Check the latest interaction, both reply queues and the overdue day count. Keep the fixed review date in the Storybook fixture.
3. **Connect the workspace and editor (017).** Register the view and open action from `ContactsPlugin.onload()`. The sibling Tasks plugin’s `src/lib/tasks-plugin.ts` shows how a view receives its owning leaf and settings. Mount `ContactsShell` and provide an `openMarkdownSession` that borrows the host App. Its disposer releases only Contacts-owned resources. Reuse `ContactMarkdownEditor.svelte` for live preview and source. Exercise save, cancel, conflict and plugin disable/re-enable through the workspace entry point.
4. **Package and qualify the plugin (018).** The current `tsconfig.build.json` compiles the inert entry point. Include the Svelte view and its assets in the package and account for the UI libraries and YAML parser currently listed as development dependencies. Install the packed artifact in a clean Lapis consumer, enable Contacts and repeat the first workflow through the UI. Run the existing package and Storybook checks alongside this acceptance. When release is authorized, publish through the chosen first-party distribution route. Verify the released npm version through a normal semver range in the target host and record the package version, installation route and host version tested.

Record progress against each requirement in the [verification matrix](verification.md). Keep the in-memory stories available for frontend regression checks as vault-backed coverage lands.
