<script lang="ts">
  import { tick } from "svelte";
  import * as ColumnCanvas from "@lapismd/design-core/shadcn/column-canvas";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import {
    BookOpen,
    CodeXml,
    Star,
    Undo2,
    UserRoundPen,
    X,
  } from "@lucide/svelte";
  import Mira from "@lapismd/mira";
  import "@lapismd/mira/styles.css";
  import Profile from "./Profile.svelte";
  import type { Contact, ContactsStore } from "./model";

  let {
    contact,
    editing,
    store,
    onchange,
    onedit,
    onfollow,
    onclose,
  }: {
    contact: Contact;
    editing: boolean;
    store: ContactsStore;
    onchange: () => void;
    onedit: () => void;
    onfollow: () => void;
    onclose: () => void;
  } = $props();

  let draft = $state<{ initial: string; value: string; error: string } | null>(
    null,
  );
  let modeButton = $state<HTMLButtonElement | null>(null);
  const dirty = $derived(draft !== null && draft.value !== draft.initial);
  const modeLabel = $derived(
    !draft
      ? "Edit Markdown"
      : dirty
        ? "Save Markdown and preview"
        : "Preview contact",
  );

  function toggleMarkdown() {
    if (!draft) {
      const source = store.source(contact.path);
      draft = { initial: source, value: source, error: "" };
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
  }
</script>

{#if !editing}
  <ColumnCanvas.Header>
    <ColumnCanvas.Title title={contact.name} />
    <ColumnCanvas.HeaderActions>
      {#if !draft}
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
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Edit contact details"
          title="Edit contact details"
          onclick={onedit}
        >
          <UserRoundPen aria-hidden="true" />
        </Button>
      {:else if dirty}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Discard Markdown changes"
          title="Discard Markdown changes"
          onclick={async () => {
            draft = null;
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
        bind:ref={modeButton}
        aria-label={modeLabel}
        title={modeLabel}
        onclick={toggleMarkdown}
      >
        {#if draft}<BookOpen aria-hidden="true" />{:else}<CodeXml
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
  <ColumnCanvas.Body>
    <div class="profile-content">
      {#if draft}
        <section class="raw-contact" aria-label="Raw contact Markdown">
          <h2>{contact.path}</h2>
          {#if draft.error}<p role="alert">{draft.error}</p>{/if}
          <Mira
            bind:value={draft.value}
            mode="source"
            theme="mira contacts"
            toolbar={false}
            sourcePath={contact.path}
            htmlPolicy="safe"
            lineWrapping
          />
        </section>
      {:else}
        <Profile
          {contact}
          today={store.today}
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
