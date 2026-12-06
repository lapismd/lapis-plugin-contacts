<script module lang="ts">
  export const formTitles = {
    create: "New contact",
    edit: "Edit contact",
    log: "Log contact",
    follow: "Add follow-up",
  } as const;
  export type FormKind = keyof typeof formTitles;
</script>

<script lang="ts">
  import { onMount, untrack } from "svelte";
  import * as ColumnCanvas from "@lapismd/design-core/shadcn/column-canvas";
  import { AvatarPicker } from "@lapismd/design-core/forms/avatar-picker";
  import { avatarColor } from "./Avatar.svelte";
  import {
    primary,
    editedNames,
    fullName,
    displayPhoto,
    editPhoto,
    birthdayDraft,
    savedBirthday,
  } from "./person";
  import ChipAutocomplete from "@lapismd/design-core/forms/ChipAutocomplete.svelte";
  import { MarkdownComposer } from "@lapismd/design-core/chat";
  import { CyclePicker, DatePicker } from "@lapismd/design-core/forms";
  import SegmentedControl from "@lapismd/design-core/forms/SegmentedControl.svelte";
  import FormField from "@lapismd/design-core/forms/FormField.svelte";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import StructuredForm from "@lapismd/design-core/forms/StructuredForm.svelte";
  import {
    contactHistoryForm,
    contactHistoryController,
    contactHistoryGroups,
    type ContactHistory,
  } from "./contact-form-config";
  import RelatedPeopleForm from "./RelatedPeopleForm.svelte";
  import ContactMethodsForm from "./ContactMethodsForm.svelte";
  import FormSectionHeader from "@lapismd/design-core/forms/FormSectionHeader.svelte";
  import type { ContactMethod, ContactMethods } from "./contact-methods";
  import {
    addDays,
    blankProfile,
    directionLabel,
    type Contact,
    type Direction,
    type ContactsStore,
  } from "./model";
  let {
    people,
    kind,
    store,
    contact,
    hidden = false,
    readVaultTags,
    ondone,
    oncancel,
  }: {
    people: Contact[];
    kind: FormKind;
    store: ContactsStore;
    contact?: Contact;
    hidden?: boolean;
    readVaultTags?: () => Promise<string[]>;
    ondone: (path?: string) => void;
    oncancel: () => void;
  } = $props();
  const original = untrack(() => contact);
  const originalName = primary(original?.names ?? []);
  let name = $state(untrack(() => contact?.name ?? ""));
  let nameOpen = $state(false);
  let photo = $state(untrack(() => displayPhoto(contact?.photos ?? [])));
  let background = $state(original?.avatarBackground);
  const copyEntries = (entries: ContactMethod[] = []) =>
    entries.map((entry) => ({ ...entry }));
  let methods = $state<ContactMethods>(
    untrack(() => ({
      emails: copyEntries(contact?.emails),
      phones: copyEntries(contact?.phones),
      urls: copyEntries(contact?.urls),
      customFields: copyEntries(contact?.customFields),
    })),
  );
  const entered = (entries: ContactMethod[]) =>
    entries.filter((entry) => entry.label.trim() || entry.value.trim());
  let groupValues = $state<string[]>(
    untrack(() => [...(contact?.groups ?? [])]),
  );
  const groupOptions = $derived(
    [...new Set(people.flatMap((person) => person.groups))].sort(),
  );
  let tags = $state(untrack(() => [...(contact?.tags ?? [])]));
  let history = $state<ContactHistory>(
    untrack(() => ({
      organizations: contact?.organizations.map((item) => ({ ...item })) ?? [],
      birthdays: contact?.birthdays.map(birthdayDraft) ?? [],
      addresses: contact?.addresses.map((item) => ({ ...item })) ?? [],
      significantDates:
        contact?.significantDates.map((item) => ({ ...item })) ?? [],
    })),
  );
  const historyController = contactHistoryController(untrack(() => history));
  const emptyHistory = $derived(
    contactHistoryGroups.filter((id) => !history[id].length).join(" "),
  );
  let relatedPeople = $state(
    untrack(() => [...(contact?.relatedPeople ?? [])]),
  );
  let tagOptions = $state<string[]>([]);
  let tagLookupError = $state("");
  let notes = $state(untrack(() => contact?.notes ?? ""));
  let formElement: HTMLFormElement;
  let error = $state("");
  let direction = $state<Direction>("mine");
  let due = $state(untrack(() => addDays(store.today, store.interval)));
  let logDate = $state(untrack(() => store.today));
  const channels = [
    "Email",
    "Message",
    "Phone call",
    "Video call",
    "Meeting",
    "Coffee",
    "Other",
  ].map((channel) => ({ value: channel, label: channel }));
  let channel = $state(channels[0].value);
  let initialDraft = "";
  function draftSnapshot() {
    return JSON.stringify([
      Array.from(new FormData(formElement).entries()),
      photo,
      background,
      methods,
      groupValues,
      tags,
      history,
      relatedPeople,
      notes,
    ]);
  }
  export function hasProfileEdits() {
    return draftSnapshot() !== initialDraft;
  }
  export function focusFirstField() {
    formElement
      .querySelector<HTMLInputElement>(
        kind === "create" || kind === "edit" ? 'input[name="name"]' : "input",
      )
      ?.focus({ preventScroll: kind !== "follow" });
  }
  onMount(() => {
    focusFirstField();
    if (kind === "create" || kind === "edit") {
      initialDraft = draftSnapshot();
      readVaultTags?.()
        .then((values) => {
          tagOptions = values;
        })
        .catch(() => {
          tagLookupError = "Vault tag suggestions are unavailable.";
        });
    }
  });
  async function submit(event: SubmitEvent) {
    event.preventDefault();
    const data = new FormData(event.currentTarget as HTMLFormElement);
    const field = (key: string) => String(data.get(key) ?? "");
    try {
      let path: string | undefined;
      if (kind === "create" || kind === "edit") {
        const parts = {
          givenName: field("givenName").trim(),
          middleName: field("middleName").trim(),
          familyName: field("familyName").trim(),
        };
        // Google can supply an unnamed Person displayed using its email address.
        const keepUnnamed =
          original &&
          !originalName &&
          name === original.name &&
          !Object.values(parts).some(Boolean);
        const names = keepUnnamed
          ? []
          : editedNames(original?.names ?? [], name, parts);
        path = await store.save(
          {
            ...blankProfile(),
            name: fullName(primary(names)) || name,
            names,
            photos: editPhoto(original?.photos ?? [], photo.trim()),
            avatarBackground: background,
            emails: entered(methods.emails),
            phones: entered(methods.phones),
            urls: entered(methods.urls),
            customFields: entered(methods.customFields),
            ...history,
            birthdays: history.birthdays.map(savedBirthday),
            relatedPeople,
            tags,
            groups: groupValues,
            notes,
            favourite: original?.favourite ?? false,
          },
          kind === "edit" ? original : undefined,
        );
      }
      if (kind === "log" && contact) {
        // The picker has no max date, so keep logged contact out of the future.
        if (!logDate || logDate > store.today)
          throw Error("Choose a contact date on or before today.");
      }
      if (kind === "log" && contact)
        await store.log(contact, {
          date: field("date"),
          channel: field("channel"),
          note: field("note").trim(),
        });
      if (kind === "follow" && contact)
        await store.open(contact, field("topic"), direction, due);

      ondone(path);
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }
</script>

{#snippet fields()}
  {#if contact && kind !== "follow" && kind !== "edit"}<h2>
      {formTitles[kind]}
    </h2>{/if}
  <div class="ui-structured-form">
    {#if kind === "create" || kind === "edit"}
      <section class="contact-name" aria-label="Name and avatar">
        <FormSectionHeader
          title={name}
          disclosureTitle="name details"
          index={0}
          total={1}
          open={nameOpen}
          movable={false}
          removable={false}
          onToggle={() => (nameOpen = !nameOpen)}
        >
          {#snippet titleContent()}
            <div class="contact-name-row">
              <AvatarPicker
                bind:value={photo}
                bind:background={
                  () => background ?? avatarColor(name),
                  (color) => (background = color)
                }
                {name}
                label="Choose contact avatar"
                size="md"
              />
              <input name="name" aria-label="Name" bind:value={name} />
            </div>
          {/snippet}
        </FormSectionHeader>
        <!-- Collapsed parts stay mounted so their inputs still submit. -->
        <div class="ui-structured-form contact-name-parts" hidden={!nameOpen}>
          <FormField label="Given name"
            ><input
              name="givenName"
              value={originalName?.givenName ?? ""}
            /></FormField
          >
          <FormField label="Middle name"
            ><input
              name="middleName"
              value={originalName?.middleName ?? ""}
            /></FormField
          >
          <FormField label="Family name"
            ><input
              name="familyName"
              value={originalName?.familyName ?? ""}
            /></FormField
          >
        </div>
      </section>
      <FormField as="div" label="Tags" align="center">
        <ChipAutocomplete
          embedded
          showLabel={false}
          label="Tags"
          value={tags}
          suggestions={tagOptions}
          uppercase={false}
          placeholder="Find or create a tag…"
          onChange={(next) => {
            tags = next;
          }}
        />
        {#if tagLookupError}<small role="status">{tagLookupError}</small>{/if}
      </FormField>
      <FormField as="div" label="Groups" align="center">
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
      <FormField as="div" label="Date" align="middle">
        <DatePicker
          bind:value={logDate}
          ariaLabel="Date"
          clearable={false}
        />
        <input type="hidden" name="date" value={logDate} />
      </FormField>
      <FormField as="div" label="Channel" align="center">
        <CyclePicker
          value={channel}
          options={channels}
          ariaLabel="Channel"
          onChange={(next) => (channel = next)}
        />
        <input type="hidden" name="channel" value={channel} />
      </FormField>
      <FormField label="Note"
        ><textarea name="note" rows="3"></textarea></FormField
      >
    {:else if kind === "follow"}
      <FormField label="Topic"><input required name="topic" /></FormField>
      <FormField as="div" label="Direction" align="center">
        <SegmentedControl
          value={direction}
          options={["mine", "theirs"]}
          labels={{
            mine: directionLabel("mine"),
            theirs: directionLabel("theirs"),
          }}
          ariaLabel="Reply direction"
          onChange={(value) => {
            if (value === "mine" || value === "theirs") direction = value;
          }}
        />
      </FormField>
      <FormField as="div" label="Due date" align="middle">
        <DatePicker
          value={due}
          ariaLabel="Due date"
          clearable={false}
          onValueChange={(next) => {
            if (next) due = next;
          }}
        />
      </FormField>
    {/if}
  </div>
  {#if kind === "create" || kind === "edit"}
    <div class="contact-optional-sections" data-empty-groups={emptyHistory}>
      <ContactMethodsForm bind:methods />
      <StructuredForm
        value={history}
        config={contactHistoryForm}
        controller={historyController}
        onChange={(next) => {
          history = next;
        }}
      />
      <RelatedPeopleForm
        bind:value={relatedPeople}
        currentPath={contact?.path}
        {people}
      />
    </div>

    <section aria-label="Contact notes">
      <h2 class="notes-heading">Markdown notes</h2>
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
{/snippet}

<form
  {hidden}
  aria-label={formTitles[kind]}
  bind:this={formElement}
  onsubmit={submit}
  class="contact-form"
  class:follow-form={kind === "follow"}
>
  {#if kind === "follow"}
    {@render fields()}
  {:else}
    <ColumnCanvas.Body>
      <div class="contact-form-fields">{@render fields()}</div>
    </ColumnCanvas.Body>
  {/if}
  {#if error}<p role="alert">{error}</p>{/if}
  <footer>
    <Button variant="outline" size="sm" type="button" onclick={oncancel}
      >Cancel</Button
    >
    <Button size="sm" type="submit">Save</Button>
  </footer>
</form>
