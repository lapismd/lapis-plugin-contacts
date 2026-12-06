<script lang="ts">
  import ContactFormSection from "./ContactFormSection.svelte";
  import { tick } from "svelte";
  import GlobeIcon from "@lucide/svelte/icons/globe";
  import ListIcon from "@lucide/svelte/icons/list";
  import MailIcon from "@lucide/svelte/icons/mail";
  import PhoneIcon from "@lucide/svelte/icons/phone";
  import FormAddButton from "@lapismd/design-core/forms/FormAddButton.svelte";
  import AddSectionChooser from "@lapismd/design-core/forms/AddSectionChooser.svelte";
  import EntryActions from "@lapismd/design-core/forms/EntryActions.svelte";
  import FormField from "@lapismd/design-core/forms/FormField.svelte";
  import { moveFormArrayItem } from "@lapismd/design-core/forms/core";
  import {
    methodInfo,
    methodKinds,
    type ContactMethods,
  } from "./contact-methods";

  let { methods = $bindable() }: { methods: ContactMethods } = $props();
  const id = $props.id();
  const icons = {
    emails: MailIcon,
    phones: PhoneIcon,
    urls: GlobeIcon,
    customFields: ListIcon,
  } as const;
  const options = methodKinds.map((kind) => ({
    value: kind,
    label: methodInfo[kind].name,
    icon: icons[kind],
  }));
  let choosing = $state(false);
  let label = $state("");

  function openChooser() {
    label = "";
    choosing = true;
  }

  async function add(value: string) {
    const kind = methodKinds.find((kind) => kind === value);
    if (!kind) return;
    const index = methods[kind].length;
    methods[kind].push({ label: label.trim(), value: "" });
    choosing = false;
    await tick();
    document.getElementById(`${id}-${kind}-${index}`)?.focus();
  }
</script>

<ContactFormSection
  title="Contact details"
  empty={methodKinds.every((kind) => !methods[kind].length)}
>
  {#each methodKinds as kind}
    {@const info = methodInfo[kind]}
    {#each methods[kind] as entry, index (entry)}
      <div
        class="contact-method-entry"
        role="group"
        aria-label={`${info.name} ${index + 1}`}
      >
        <EntryActions
          {index}
          total={methods[kind].length}
          removeLabel={`Remove ${info.name} ${index + 1}`}
          onRemove={() => methods[kind].splice(index, 1)}
          onMove={(direction) =>
            (methods[kind] = moveFormArrayItem(
              methods[kind],
              index,
              direction,
            ))}
        >
          <div class="ui-structured-form">
            <FormField label={info.name}
              ><input
                id={`${id}-${kind}-${index}`}
                type={info.type}
                bind:value={entry.value}
                required={!!entry.label.trim()}
              /></FormField
            >
            <FormField label="Label"
              ><input
                bind:value={entry.label}
                placeholder="e.g. Work"
              /></FormField
            >
          </div>
        </EntryActions>
      </div>
    {/each}
  {/each}
  {#if choosing}
    <p class="detail-label-caption">Label (optional)</p>
    <AddSectionChooser
      open
      title={label}
      {options}
      addLabel="Add contact detail"
      inputLabel="Detail label (optional)"
      cancelLabel="Cancel adding detail"
      optionLabel="Contact type"
      onOpen={openChooser}
      onCancel={() => (choosing = false)}
      onTitleChange={(next) => (label = next)}
      onChoose={add}
    />
  {:else}
    <FormAddButton label="Add contact detail" onclick={openChooser} />
  {/if}
</ContactFormSection>
