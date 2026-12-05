<script lang="ts">
  import { tick } from "svelte";
  import * as ColumnCanvas from "@lapismd/design-core/shadcn/column-canvas";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import {
    BookOpen,
    ChevronRight,
    CodeXml,
    Eye,
    Star,
    Undo2,
    Pencil,
    X,
  } from "@lucide/svelte";
  import type {
    OpenMarkdownSession,
    ContactEditorMode,
  } from "./ContactMarkdownEditor.svelte";
  import "@lapismd/mira/styles.css";
  import Profile from "./Profile.svelte";
  import type { FormKind } from "./ContactForm.svelte";
  import type { Contact, ContactsStore } from "./model";

  let {
    people,
    contact,
    activeForm,
    markdownOpen = $bindable(),
    onshowprofile,
    followOpen,
    onfollowclose,
    onfollowsave,
    openMarkdownSession,
    store,
    onchange,
    onedit,
    onfollow,
    onclose,
    onselect,
    onrevealpath,
  }: {
    people: Contact[];
    contact: Contact;
    activeForm: Exclude<FormKind, "follow"> | null;
    markdownOpen: boolean;
    onshowprofile: () => void;
    followOpen: boolean;
    onfollowclose: () => void;
    onfollowsave: () => void;
    openMarkdownSession: OpenMarkdownSession;
    store: ContactsStore;
    onchange: () => void;
    onedit: () => void;
    onfollow: () => void;
    onclose: () => void;
    onselect: (path: string) => void;
    /** Reveals a vault folder in the host's file explorer. */
    onrevealpath?: (path: string) => void;
  } = $props();
  // Folder crumbs then the file name, as lapis-notes builds view headers.
  const pathParts = $derived(contact.path.split("/").filter(Boolean));
  const folders = $derived(
    pathParts.slice(0, -1).map((label, index) => ({
      label,
      path: pathParts.slice(0, index + 1).join("/"),
    })),
  );

  let draft = $state<{ initial: string; value: string; error: string } | null>(
    null,
  );
  let editorMode = $state<ContactEditorMode>("live-preview");
  const switchLabel = $derived(
    editorMode === "live-preview" ? "Use Markdown source" : "Use live preview",
  );
  let detailsButton = $state<HTMLButtonElement | null>(null);
  const dirty = $derived(draft !== null && draft.value !== draft.initial);
  const readingMarkdown = $derived(
    markdownOpen && !!draft && !activeForm && !followOpen,
  );
  const detailsLabel = $derived(
    activeForm === "edit" ? "Preview saved contact" : "Edit contact details",
  );
  const modeLabel = $derived(
    !readingMarkdown
      ? "Edit Markdown"
      : dirty
        ? "Save Markdown and preview"
        : "Preview contact",
  );

  // Failed vault writes leave the saved contact untouched; say so near the action.
  let actionError = $state("");
  async function apply(action: () => unknown) {
    actionError = "";
    try {
      await action();
      onchange();
    } catch (e) {
      actionError = e instanceof Error ? e.message : String(e);
    }
  }

  // Edits queue so each applies to the contact the previous one produced:
  // a topic saved on blur and a direction chosen next must not clash.
  let editTail: Promise<unknown> = Promise.resolve();
  function editFollowUp(
    id: string,
    changes: Parameters<ContactsStore["edit"]>[2],
  ) {
    const run = editTail.then(async () => {
      await tick();
      await store.edit(contact, id, changes);
      onchange();
      await tick();
    });
    editTail = run.catch(() => undefined);
    return run;
  }

  async function toggleMarkdown() {
    if (!readingMarkdown || !draft) {
      onshowprofile();
      if (!draft || !dirty) {
        editorMode = "live-preview";
        const source = store.source(contact.path);
        draft = { initial: source, value: source, error: "" };
      }
      markdownOpen = true;
      return;
    }
    try {
      if (dirty) {
        await store.replaceSource(contact.path, draft.value, draft.initial);
        onchange();
      }
    } catch (e) {
      draft.error = e instanceof Error ? e.message : String(e);
      return;
    }
    draft = null;
    markdownOpen = false;
  }
</script>

{#if !activeForm || activeForm === "edit"}
  <ColumnCanvas.Header>
    <ColumnCanvas.Title title={contact.name} />
    <ColumnCanvas.HeaderActions>
      {#if !readingMarkdown}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Favourite"
          title="Favourite"
          aria-pressed={contact.favourite}
          onclick={() =>
            apply(() =>
              store.save(
                { ...contact, favourite: !contact.favourite },
                contact,
              ),
            )}
          ><Star
            aria-hidden="true"
            fill={contact.favourite ? "currentColor" : "none"}
          /></Button
        >
      {:else if dirty}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Discard Markdown changes"
          title="Discard Markdown changes"
          onclick={async () => {
            draft = null;
            markdownOpen = false;
            await tick();
            detailsButton?.focus();
          }}
        >
          <Undo2 aria-hidden="true" />
        </Button>
      {/if}
      <Button
        variant="ghost"
        size="icon-sm"
        bind:ref={detailsButton}
        aria-label={detailsLabel}
        title={detailsLabel}
        onclick={() => {
          if (activeForm === "edit") {
            markdownOpen = false;
            onshowprofile();
          } else onedit();
        }}
      >
        {#if activeForm === "edit"}<BookOpen
            aria-hidden="true"
          />{:else}<Pencil aria-hidden="true" />{/if}
      </Button>
      {#if readingMarkdown}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={switchLabel}
          title={switchLabel}
          onclick={() =>
            (editorMode =
              editorMode === "live-preview" ? "source" : "live-preview")}
        >
          {#if editorMode === "live-preview"}<CodeXml
              aria-hidden="true"
            />{:else}<Eye aria-hidden="true" />{/if}
        </Button>
      {/if}
      {#if readingMarkdown || activeForm === "edit"}
        <!-- Raw Markdown is an editing tool: offer it from the edit screen. -->
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={modeLabel}
          title={modeLabel}
          onclick={toggleMarkdown}
        >
          {#if readingMarkdown}<BookOpen aria-hidden="true" />{:else}<Pencil
              aria-hidden="true"
            />{/if}
        </Button>
      {/if}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Close profile"
        title="Close profile"
        onclick={onclose}
      >
        <X aria-hidden="true" />
      </Button>
    </ColumnCanvas.HeaderActions>
  </ColumnCanvas.Header>
{/if}
{#if !activeForm}
  <ColumnCanvas.Body>
    <div class="profile-content">
      {#if readingMarkdown && draft}
        <section class="raw-contact" aria-label="Contact Markdown editor">
          <h2 class="visually-hidden">Markdown source</h2>
          <nav class="raw-contact-path" aria-label="File path">
            <ol>
              {#each folders as folder (folder.path)}
                <li>
                  <button
                    type="button"
                    title={`Reveal ${folder.path} in file explorer`}
                    onclick={() => onrevealpath?.(folder.path)}
                    >{folder.label}</button
                  >
                </li>
                <li class="raw-contact-path-separator" aria-hidden="true">
                  <ChevronRight />
                </li>
              {/each}
              <li aria-current="page">{pathParts.at(-1)}</li>
            </ol>
          </nav>
          {#if draft.error}<p role="alert">{draft.error}</p>{/if}
          {#await import("./ContactMarkdownEditor.svelte") then module}
            <module.default
              {openMarkdownSession}
              sourcePath={contact.path}
              mode={editorMode}
              bind:value={draft.value}
            />
          {/await}
        </section>
      {:else}
        {#if actionError}<p role="alert">
            {actionError}
          </p>{/if}
        <Profile
          {people}
          {onselect}
          {contact}
          {store}
          {followOpen}
          {onfollowclose}
          onfollowsave={() => {
            if (draft && !dirty) {
              const source = store.source(contact.path);
              draft = { initial: source, value: source, error: "" };
            }
            onfollowsave();
          }}
          follow={onfollow}
          resolve={(id) =>
            apply(() => store.resolve(contact, id))}
          edit={editFollowUp}
          reopen={(id) =>
            apply(() => store.reopen(contact, id))}
          remove={(id) =>
            apply(() => store.remove(contact, id))}
        />
      {/if}
    </div>
  </ColumnCanvas.Body>
{/if}
