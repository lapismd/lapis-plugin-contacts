<script lang="ts">
  import { tick } from "svelte";
  import * as ColumnCanvas from "@lapismd/design-core/shadcn/column-canvas";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import {
    BookOpen,
    CodeXml,
    Eye,
    Star,
    Undo2,
    UserRoundPen,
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
  } = $props();

  let draft = $state<{ initial: string; value: string; error: string } | null>(
    null,
  );
  let editorMode = $state<ContactEditorMode>("live-preview");
  const switchLabel = $derived(
    editorMode === "live-preview" ? "Use Markdown source" : "Use live preview",
  );
  let modeButton = $state<HTMLButtonElement | null>(null);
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

  function toggleMarkdown() {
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
        store.replaceSource(contact.path, draft.value, draft.initial);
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
          onclick={() => {
            store.save({ ...contact, favourite: !contact.favourite }, contact);
            onchange();
          }}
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
            modeButton?.focus();
          }}
        >
          <Undo2 aria-hidden="true" />
        </Button>
      {/if}
      <Button
        variant="ghost"
        size="icon-sm"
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
          />{:else}<UserRoundPen aria-hidden="true" />{/if}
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
      <Button
        variant="ghost"
        size="icon-sm"
        bind:ref={modeButton}
        aria-label={modeLabel}
        title={modeLabel}
        onclick={toggleMarkdown}
      >
        {#if readingMarkdown}<BookOpen aria-hidden="true" />{:else}<CodeXml
            aria-hidden="true"
          />{/if}
      </Button>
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
          <h2>{contact.path}</h2>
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
          resolve={(id) => {
            store.resolve(contact, id);
            onchange();
          }}
        />
      {/if}
    </div>
  </ColumnCanvas.Body>
{/if}
