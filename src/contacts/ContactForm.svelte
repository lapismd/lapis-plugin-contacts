<script lang="ts">
  import { untrack } from "svelte";
  import ChipAutocomplete from "@lapismd/design-core/forms/ChipAutocomplete.svelte";
  import { MarkdownComposer } from "@lapismd/design-core/chat";
  import * as Dialog from "@lapismd/design-core/shadcn/dialog";
  import {
    addDays,
    blankProfile,
    type Contact,
    type Direction,
    type ContactsStore,
  } from "./model";
  type FormKind = "create" | "edit" | "log" | "follow" | "settings";
  let {
    kind,
    store,
    contact,
    ondone,
    oncancel,
  }: {
    kind: FormKind;
    store: ContactsStore;
    contact?: Contact;
    ondone: (path?: string) => void;
    oncancel: () => void;
  } = $props();
  const titles = {
    create: "New contact",
    edit: "Edit contact",
    log: "Log contact",
    follow: "Add follow-up",
    settings: "Contacts settings",
  };
  let dialog = $state<HTMLElement | null>(null);
  const groupsInputId = $props.id();
  let groupValues = $state<string[]>(
    untrack(() => [...(contact?.groups ?? [])]),
  );
  const groupOptions = $derived(
    [...new Set(store.list().flatMap((person) => person.groups))].sort(),
  );
  let notes = $state(untrack(() => contact?.notes ?? ""));
  let formElement: HTMLFormElement;
  let error = $state("");
  function submit(event: SubmitEvent) {
    event.preventDefault();
    const data = new FormData(event.currentTarget as HTMLFormElement);
    const field = (key: string) => String(data.get(key) ?? "");
    try {
      let path: string | undefined;
      if (kind === "settings")
        store.configure(field("folder"), Number(field("days")));
      if (kind === "create" || kind === "edit") {
        path = store.save(
          {
            ...blankProfile(),
            name: field("name"),
            role: field("role"),
            organisation: field("organisation"),
            email: field("email"),
            phone: field("phone"),
            groups: groupValues,
            notes,
            favourite: contact?.favourite ?? false,
          },
          kind === "edit" ? contact : undefined,
        );
      }
      if (kind === "log" && contact)
        store.log(contact, {
          date: field("date"),
          channel: field("channel"),
          note: field("note").trim(),
        });
      if (kind === "follow" && contact)
        store.open(
          contact,
          field("topic"),
          field("direction") as Direction,
          field("due"),
        );

      ondone(path);
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }
</script>

<Dialog.Root
  open={true}
  onOpenChange={(open) => {
    if (!open) oncancel();
  }}
>
  <Dialog.Content
    bind:ref={dialog}
    portalProps={{ disabled: true }}
    showCloseButton={false}
    class="contact-dialog"
    aria-describedby={undefined}
  >
    <form bind:this={formElement} onsubmit={submit} class="contact-form">
      <Dialog.Title>{titles[kind]}</Dialog.Title>
      {#if kind === "create" || kind === "edit"}
        <label
          >Name<input name="name" required value={contact?.name ?? ""} /></label
        >
        <div class="form-pair">
          <label>Role<input name="role" value={contact?.role ?? ""} /></label
          ><label
            >Organisation<input
              name="organisation"
              value={contact?.organisation ?? ""}
            /></label
          >
        </div>
        <div class="form-pair">
          <label
            >Email<input
              type="email"
              name="email"
              value={contact?.email ?? ""}
            /></label
          ><label
            >Phone<input
              type="tel"
              name="phone"
              value={contact?.phone ?? ""}
            /></label
          >
        </div>
        <div class="groups-field">
          <label for={groupsInputId}>Groups</label>
          <div class="groups-control">
            <ChipAutocomplete
              id={groupsInputId}
              embedded
              showLabel={false}
              label="Groups"
              value={groupValues}
              suggestions={groupOptions}
              uppercase={false}
              placeholder="Find or create a group…"
              suggestionPortalProps={dialog ? { to: dialog } : undefined}
              onChange={(next) => {
                groupValues = next;
              }}
            />
          </div>
        </div>
        <section aria-label="Contact notes">
          <h3>Markdown notes</h3>
          <MarkdownComposer
            bind:value={notes}
            presentation="framed"
            label="Notes composer"
            inputLabel="Markdown notes"
            placeholder="Write a note…"
            showSendButton={false}
            showHint={false}
            submitOnEnter={false}
            onSubmit={() => formElement.requestSubmit()}
          />
        </section>
      {:else if kind === "log"}
        <label
          >Date<input
            name="date"
            type="date"
            required
            value={store.today}
            max={store.today}
          /></label
        >
        <label
          >Channel<select name="channel"
            >{#each ["Email", "Message", "Phone call", "Video call", "Meeting", "Coffee", "Other"] as channel}<option
                >{channel}</option
              >{/each}</select
          ></label
        >
        <label>Note<textarea name="note" rows="3"></textarea></label>
      {:else if kind === "follow"}
        <label>Topic<input required name="topic" /></label>
        <label
          >Direction<select name="direction"
            ><option value="mine">I owe a reply</option><option value="theirs"
              >Waiting on them</option
            ></select
          ></label
        >
        <label
          >Due date<input
            name="due"
            type="date"
            required
            value={addDays(store.today, store.interval)}
          /></label
        >
      {:else}
        <label
          >Contacts folder<input
            name="folder"
            value={"/" + store.folder}
            required
          /></label
        >
        <label
          >Default reply interval (days)<input
            type="number"
            min="0"
            max="3650"
            name="days"
            required
            value={store.interval}
          /></label
        >
      {/if}
      {#if error}<p role="alert">{error}</p>{/if}
      <footer>
        <button
          class="action"
          type="button"
          onclick={() => {
            oncancel();
          }}>Cancel</button
        ><button class="action primary" type="submit">Save</button>
      </footer>
    </form>
  </Dialog.Content></Dialog.Root
>
