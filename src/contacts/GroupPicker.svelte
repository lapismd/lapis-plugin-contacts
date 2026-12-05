<script lang="ts">
  import { Folder, Check } from "@lucide/svelte";
  import * as CommandView from "@lapismd/design-core/shadcn/command-view";
  import * as Popover from "@lapismd/design-core/shadcn/popover";
  import NavigationButton from "./NavigationButton.svelte";
  let {
    groups,
    selected,
    compact,
    onselect,
  }: {
    groups: string[];
    selected: string;
    compact: boolean;
    onselect: (group: string) => void;
  } = $props();
  const listId = $props.id();
  let open = $state(false),
    query = $state(""),
    input = $state<HTMLInputElement | null>(null);
  const visible = $derived(
    groups.filter((group) =>
      group.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
    ),
  );
</script>

<Popover.Root
  bind:open
  onOpenChange={(next) => {
    if (next) query = "";
  }}
>
  <Popover.Trigger
    >{#snippet child({ props })}<NavigationButton
        {...props}
        label="Groups"
        icon={Folder}
        {compact}
        count={groups.length}
        active={!!selected}
      />{/snippet}</Popover.Trigger
  >
  <Popover.Content
    role="dialog"
    aria-label="Choose a group"
    side={compact ? "right" : "bottom"}
    align="start"
    sideOffset={6}
    style="--ui-popover-width:min(17rem,calc(100vw - 2rem));--ui-popover-padding:0;"
    onOpenAutoFocus={(event) => {
      event.preventDefault();
      input?.focus();
    }}
  >
    <CommandView.Root label="Search groups" shouldFilter={false} loop>
      <CommandView.Input
        bind:value={query}
        bind:ref={input}
        aria-controls={listId}
        aria-label="Search groups"
        placeholder="Search groups…"
      />
      <CommandView.List id={listId} aria-label="Contact groups"
        ><CommandView.Group value="groups">
          {#each visible as group (group)}
            <CommandView.Item
              value={group}
              data-checked={selected === group}
              onSelect={() => {
                open = false;
                onselect(group);
              }}
            >
              <CommandView.ItemIcon><Folder /></CommandView.ItemIcon
              ><CommandView.ItemLabel>{group}</CommandView.ItemLabel>
              {#if selected === group}<CommandView.Shortcut
                  ><Check size={14} /></CommandView.Shortcut
                >{/if}
            </CommandView.Item>
          {/each}
        </CommandView.Group><CommandView.Empty
          >No matching groups</CommandView.Empty
        ></CommandView.List
      >
    </CommandView.Root>
  </Popover.Content>
</Popover.Root>
