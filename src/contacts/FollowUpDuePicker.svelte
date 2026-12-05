<script lang="ts">
  import { parseDate, getLocalTimeZone } from "@internationalized/date";
  import { CalendarDays } from "@lucide/svelte";
  import TaskDueCalendar from "@lapismd/design-core/forms/TaskDueCalendar.svelte";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import * as Popover from "@lapismd/design-core/shadcn/popover";
  import { addDays } from "./model";

  let { value = $bindable(), today }: { value: string; today: string } =
    $props();
  let open = $state(false);
  const date = $derived(parseDate(value));
  const formatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
  const label = $derived(formatter.format(date.toDate(getLocalTimeZone())));

  function select(next: string) {
    value = next;
    open = false;
  }
</script>

<Popover.Root bind:open>
  <Popover.Trigger>
    {#snippet child({ props })}
      <Button
        {...props}
        type="button"
        variant="outline"
        size="sm"
        aria-label={`Due date: ${label}`}
      >
        <CalendarDays aria-hidden="true" />{label}
      </Button>
    {/snippet}
  </Popover.Trigger>
  <Popover.Content
    role="dialog"
    aria-label="Choose due date"
    align="start"
    style="--ui-popover-width:fit-content;"
  >
    <div class="quick-dates">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onclick={() => select(today)}>Today</Button
      >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onclick={() => select(addDays(today, 1))}>Tomorrow</Button
      >
    </div>
    <TaskDueCalendar
      value={date}
      onValueChange={(next) => {
        if (next) select(next.toString());
      }}
    />
  </Popover.Content>
</Popover.Root>

<style>
  .quick-dates {
    display: flex;
    gap: 0.25rem;
    margin-bottom: 0.25rem;
  }
</style>
