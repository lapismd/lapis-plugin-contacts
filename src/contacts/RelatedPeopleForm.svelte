<script lang="ts">
  import * as CommandView from "@lapismd/design-core/shadcn/command-view";
  import * as Popover from "@lapismd/design-core/shadcn/popover";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { Plus, X } from "@lucide/svelte";
  import type { Contact } from "./model";
  import ContactFormSection from "./ContactFormSection.svelte";

  let {
    people,
    currentPath,
    value = $bindable(),
  }: { people: Contact[]; currentPath?: string; value: string[] } = $props();
  let open = $state(false);
  let search = $state("");
  const listId = $props.id();
  const available = $derived(
    people.filter(
      (person) =>
        person.path !== currentPath &&
        !value.includes(person.path) &&
        !value.includes(person.resourceName) &&
        (person.name + " " + person.path)
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
    ),
  );
</script>

<ContactFormSection title="Related people" populated={value.length > 0}>
  {#each value as path (path)}
    {@const name =
      people.find(
        (person) => person.resourceName === path || person.path === path,
      )?.name ?? path}
    <div class="related-person">
      <span>{name}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={`Remove ${name}`}
        onclick={() => (value = value.filter((item) => item !== path))}
        ><X aria-hidden="true" /></Button
      >
    </div>
  {/each}
  <Popover.Root bind:open onOpenChange={() => (search = "")}>
    <Popover.Trigger class="ui-form-add-button" data-presentation="panel">
      <Plus aria-hidden="true" />Add related person
    </Popover.Trigger>
    <Popover.Content
      role="dialog"
      aria-label="Choose a contact"
      align="start"
      style="--ui-popover-padding:0;"
    >
      <CommandView.Root label="Choose a contact" shouldFilter={false} loop>
        <CommandView.Input
          bind:value={search}
          aria-label="Search contacts"
          aria-controls={listId}
          placeholder="Search contacts…"
        />
        <CommandView.List id={listId} aria-label="Available contacts">
          <CommandView.Group value="contacts">
            {#each available as person (person.path)}
              <CommandView.Item
                value={person.path}
                onSelect={() => {
                  value = [...value, person.resourceName];
                  open = false;
                }}
              >
                <CommandView.ItemLabel>{person.name}</CommandView.ItemLabel>
                <CommandView.ItemDescription
                  >{person.path}</CommandView.ItemDescription
                >
              </CommandView.Item>
            {/each}
          </CommandView.Group>
          <CommandView.Empty>No matching contacts</CommandView.Empty>
        </CommandView.List>
      </CommandView.Root>
    </Popover.Content>
  </Popover.Root>
</ContactFormSection>

<style>
  .related-person {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding-block: 0.25rem;
  }
</style>
