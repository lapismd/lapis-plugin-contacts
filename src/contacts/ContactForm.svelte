<script module lang="ts">
  export const formTitles = {
    create: "New contact",
    edit: "Edit contact",
    log: "Log contact",
    follow: "Add follow-up",
    settings: "Contacts settings",
  } as const;
  export type FormKind = keyof typeof formTitles;
</script>

<script lang="ts">
  import { onMount, untrack } from "svelte";
  import ChipAutocomplete from "@lapismd/design-core/forms/ChipAutocomplete.svelte";
  import { MarkdownComposer } from "@lapismd/design-core/chat";
  import * as ColumnCanvas from "@lapismd/design-core/shadcn/column-canvas";
  import FormField from "@lapismd/design-core/forms/FormField.svelte";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import ContactMethodsForm from "./ContactMethodsForm.svelte";
  import type { ContactMethod, ContactMethods } from "./contact-methods";
  import {
    addDays,
    blankProfile,
    type Contact,
    type Direction,
    type ContactsStore,
  } from "./model";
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
  const copyEntries = (entries: ContactMethod[] = []) =>
    entries.map((entry) => ({ ...entry }));
  let methods = $state<ContactMethods>(
    untrack(() => ({
      emails: copyEntries(contact?.emails),
      phones: copyEntries(contact?.phones),
      urls: copyEntries(contact?.urls),
    })),
  );
  const entered = (entries: ContactMethod[]) =>
    entries.filter((entry) => entry.label.trim() || entry.value.trim());
  let groupValues = $state<string[]>(
    untrack(() => [...(contact?.groups ?? [])]),
  );
  const groupOptions = $derived(
    [...new Set(store.list().flatMap((person) => person.groups))].sort(),
  );
  let notes = $state(untrack(() => contact?.notes ?? ""));
  let formElement: HTMLFormElement;
  let error = $state("");
  onMount(() =>
    formElement
      .querySelector<HTMLInputElement>("input")
      ?.focus({ preventScroll: true }),
  );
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
            emails: entered(methods.emails),
            phones: entered(methods.phones),
            urls: entered(methods.urls),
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

<ColumnCanvas.Header><ColumnCanvas.Title /></ColumnCanvas.Header>
<ColumnCanvas.Body>
  <form
    aria-label={formTitles[kind]}
    bind:this={formElement}
    onsubmit={submit}
    class="contact-form"
  >
    {#if contact}<h2>{formTitles[kind]}</h2>{/if}
    <div class="ui-structured-form">
      {#if kind === "create" || kind === "edit"}
        <FormField label="Name"
          ><input name="name" required value={contact?.name ?? ""} /></FormField
        >
        <FormField label="Role"
          ><input name="role" value={contact?.role ?? ""} /></FormField
        >
        <FormField label="Organisation"
          ><input
            name="organisation"
            value={contact?.organisation ?? ""}
          /></FormField
        >
        <FormField as="div" label="Groups">
          <ChipAutocomplete
            embedded
            showLabel={false}
            label="Groups"
            value={groupValues}
            suggestions={groupOptions}
            uppercase={false}
            placeholder="Find or create a group…"
            onChange={(next) => {
              groupValues = next;
            }}
          />
        </FormField>
      {:else if kind === "log"}
        <FormField label="Date"
          ><input
            name="date"
            type="date"
            required
            value={store.today}
            max={store.today}
          /></FormField
        >
        <FormField label="Channel"
          ><select name="channel">
            {#each ["Email", "Message", "Phone call", "Video call", "Meeting", "Coffee", "Other"] as channel}<option
                >{channel}</option
              >{/each}
          </select></FormField
        >
        <FormField label="Note"
          ><textarea name="note" rows="3"></textarea></FormField
        >
      {:else if kind === "follow"}
        <FormField label="Topic"><input required name="topic" /></FormField>
        <FormField label="Direction"
          ><select name="direction"
            ><option value="mine">I owe a reply</option><option value="theirs"
              >Waiting on them</option
            ></select
          ></FormField
        >
        <FormField label="Due date"
          ><input
            name="due"
            type="date"
            required
            value={addDays(store.today, store.interval)}
          /></FormField
        >
      {:else}
        <FormField label="Contacts folder"
          ><input
            name="folder"
            value={"/" + store.folder}
            required
          /></FormField
        >
        <FormField label="Default reply interval (days)"
          ><input
            type="number"
            min="0"
            max="3650"
            name="days"
            required
            value={store.interval}
          /></FormField
        >
      {/if}
    </div>
    {#if kind === "create" || kind === "edit"}
      <ContactMethodsForm bind:methods />
      <section aria-label="Contact notes">
        <h3>Markdown notes</h3>
        <MarkdownComposer
          class="contact-notes-composer"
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
    {/if}
    {#if error}<p role="alert">{error}</p>{/if}
    <footer>
      <Button variant="outline" size="sm" type="button" onclick={oncancel}
        >Cancel</Button
      >
      <Button size="sm" type="submit">Save</Button>
    </footer>
  </form>
</ColumnCanvas.Body>
