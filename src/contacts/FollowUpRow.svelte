<script lang="ts">
  import { tick } from "svelte";
  import { EllipsisVertical, Trash2 } from "@lucide/svelte";
  import * as SwipeItem from "@lapismd/design-core/shadcn/swipe-item";
  import type { SwipeItemOpen } from "@lapismd/design-core/shadcn/swipe-item";
  import { DatePicker } from "@lapismd/design-core/forms";
  import FormField from "@lapismd/design-core/forms/FormField.svelte";
  import SegmentedControl from "@lapismd/design-core/forms/SegmentedControl.svelte";
  import { directionLabel, dueLabel, type FollowUp } from "./model";

  let {
    reply,
    today,
    open,
    onopen,
    onclose,
    onedit,
    onresolve,
    onreopen,
    onremove,
  }: {
    reply: FollowUp;
    today: string;
    /** Whether this row shows its inline editor, as task lines do. */
    open: boolean;
    onopen: () => void;
    onclose: () => void;
    /** Saves a change straight away; throws to reject it. */
    onedit: (
      changes: Partial<Pick<FollowUp, "topic" | "direction" | "due">>,
    ) => void | Promise<void>;
    onresolve: () => void;
    onreopen: () => void;
    onremove: () => void;
  } = $props();

  const done = $derived(!!reply.resolved);
  let swipeOpen = $state<SwipeItemOpen>(null);

  let topic = $state("");
  let error = $state("");
  let topicInput = $state<HTMLInputElement | null>(null);
  let titleButton = $state<HTMLButtonElement | null>(null);

  async function start() {
    topic = reply.topic;
    error = "";
    onopen();
    await tick();
    topicInput?.focus();
    topicInput?.select();
  }

  async function save(changes: Parameters<typeof onedit>[0]) {
    try {
      await onedit(changes);
      error = "";
      return true;
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
      return false;
    }
  }

  /** Keeps a changed topic; an empty or unchanged one reverts quietly. */
  async function saveTopic() {
    const next = topic.trim();
    if (!next) topic = reply.topic;
    else if (next !== reply.topic) return save({ topic: next });
    return true;
  }

  async function finish(keep: boolean) {
    if (keep && !(await saveTopic())) return;
    onclose();
    await tick();
    titleButton?.focus();
  }
</script>

<!-- Delete follows the tasks plugin: swipe the row, or use the hover ⋮ trigger. -->
<SwipeItem.Root class="reply-swipe" bind:open={swipeOpen} disabled={open}>
  <SwipeItem.Actions
    side="end"
    aria-label="Follow-up delete actions"
    onFullSwipe={onremove}
  >
    <SwipeItem.Action
      variant="destructive"
      size="icon"
      class="reply-swipe-delete"
      aria-label={`Delete follow-up ${reply.topic}`}
      title={`Delete follow-up ${reply.topic}`}
      onclick={onremove}
    >
      <Trash2 />
    </SwipeItem.Action>
  </SwipeItem.Actions>
  <SwipeItem.Content class="reply-swipe-content">
<div class="reply" class:reply-open={open} class:reply-completed={done}>
  <button
    class="resolve-check"
    aria-pressed={done}
    aria-label={(done ? "Reopen " : "Resolve ") + reply.topic}
    title={done ? "Reopen follow-up" : "Resolve follow-up"}
    onclick={done ? onreopen : onresolve}
  ></button>
  <div class="reply-main">
    <small>{directionLabel(reply.direction)}</small>
    {#if open}
      <input
        bind:this={topicInput}
        bind:value={topic}
        class="reply-topic-input"
        aria-label="Follow-up topic"
        aria-invalid={error ? "true" : undefined}
        onblur={() => saveTopic()}
        onkeydown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            void finish(true);
          } else if (event.key === "Escape") {
            event.preventDefault();
            topic = reply.topic;
            void finish(false);
          }
        }}
      />
      <div class="ui-structured-form reply-fields">
        <FormField as="div" label="Direction" align="center">
          <SegmentedControl
            value={reply.direction}
            options={["mine", "theirs"]}
            labels={{
              mine: directionLabel("mine"),
              theirs: directionLabel("theirs"),
            }}
            ariaLabel="Reply direction"
            onChange={(value) => {
              if (value === "mine" || value === "theirs")
                save({ direction: value });
            }}
          />
        </FormField>
        <FormField as="div" label="Due date" align="middle">
          <DatePicker
            value={reply.due}
            ariaLabel="Due date"
            clearable={false}
            onValueChange={(next) => {
              if (next) save({ due: next });
            }}
          />
        </FormField>
      </div>
      {#if error}<p class="reply-error" role="alert">{error}</p>{/if}
      <button
        type="button"
        class="text-action reply-done"
        onclick={() => finish(true)}>Done</button
      >
    {:else}
      {#if done}
        <strong class="reply-title">{reply.topic}</strong>
        <span class="due">Completed {reply.resolved}</span>
      {:else}
        <button
          bind:this={titleButton}
          type="button"
          class="reply-title"
          title="Edit follow-up"
          onclick={start}><strong>{reply.topic}</strong></button
        >
        <span class="due" class:late={reply.due < today}
          >{dueLabel(reply.due, today)}</span
        >
      {/if}
    {/if}
  </div>
  {#if !open}
    <SwipeItem.Trigger
      side="end"
      class="reply-swipe-trigger"
      aria-label={`Show delete action for ${reply.topic}`}
      title="Show delete action"
    >
      <EllipsisVertical />
    </SwipeItem.Trigger>
  {/if}
</div>
  </SwipeItem.Content>
</SwipeItem.Root>
