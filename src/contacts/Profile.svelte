<script lang="ts">
  import {
    Clock3,
    Mail,
    Phone,
    Link as LinkIcon,
    Building2,
    TextCursorInput,
    NotebookPen,
    CornerDownLeft,
    ListChecks,
  } from "@lucide/svelte";
  import { MarkdownPreview } from "@lapismd/mira/preview";
  import ContactForm from "./ContactForm.svelte";
  import type { ContactsStore } from "./model";
  import { formatBirthday, primary } from "./person";
  import { formatAddress } from "./contact-fields";
  import Avatar from "./Avatar.svelte";
  import { methodKinds, methodInfo, methodHref } from "./contact-methods";
  const icons = {
    emails: Mail,
    phones: Phone,
    urls: LinkIcon,
    customFields: TextCursorInput,
  };
  import {
    type Contact,
    type FollowUp,
    completed,
    pending,
    lastContact,
    timeline,
  } from "./model";
  import FollowUpRow from "./FollowUpRow.svelte";
  let {
    people,
    contact,
    store,
    followOpen,
    onfollowclose,
    onfollowsave,
    resolve,
    reopen,
    remove,
    edit,
    onselect,
    follow,
  }: {
    people: Contact[];
    contact: Contact;
    store: ContactsStore;
    followOpen: boolean;
    onfollowclose: () => void;
    onfollowsave: () => void;
    resolve: (id: string) => void;
    reopen: (id: string) => void;
    remove: (id: string) => void;
    edit: (
      id: string,
      changes: Partial<Pick<FollowUp, "topic" | "direction" | "due">>,
    ) => void | Promise<void>;
    onselect: (path: string) => void;
    follow: () => void;
  } = $props();
  const followId = $props.id();
  /** The follow-up whose inline editor is open; one at a time. */
  let editing = $state<string | null>(null);
  let showCompleted = $state(false);
  const done = $derived(completed(contact));
  const completedLabel = $derived(
    `${showCompleted ? "Hide" : "Show"} completed follow-ups`,
  );
  const organization = $derived(primary(contact.organizations));
  const today = $derived(store.today);
  const open = $derived(pending(contact));
  const last = $derived(timeline(contact)[0]);
</script>

<div class="profile">
  <header class="identity">
    <Avatar {contact} large />
    <div class="identity-text">
      <h2>{contact.name}</h2>
      {#if organization?.title || organization?.name}
        <p class="subtitle">
          {[organization?.title, organization?.name]
            .filter(Boolean)
            .join(" · ")}
        </p>
      {/if}
    </div>
    {#if contact.groups.length || contact.tags.length}
      <div class="tags">
        {#each contact.groups as group}<span>{group}</span>{/each}
        {#each contact.tags as tag}<span>#{tag}</span>{/each}
      </div>
    {/if}
  </header>
  <div class="last">
    <Clock3 />
    <div>
      <small>Last contacted</small><strong>{lastContact(contact, today)}</strong
      >{#if last}<small>{last.date} · {last.channel}</small>{/if}
    </div>
  </div>
  <section>
    <div class="replies-header">
      <h3>
        <CornerDownLeft /> Pending replies
        <span class="count">{open.length}</span>
      </h3>
      {#if done.length}<button
        type="button"
        class="action icon replies-completed-toggle"
        aria-pressed={showCompleted}
        title={completedLabel}
        onclick={() => (showCompleted = !showCompleted)}
        ><ListChecks aria-hidden="true" /><span class="visually-hidden"
          >{completedLabel}
        </span><span>{done.length}</span></button
      >{/if}
    </div>
    {#snippet row(reply: FollowUp)}
      <FollowUpRow
        {reply}
        {today}
        open={editing === reply.id}
        onopen={() => (editing = reply.id)}
        onclose={() => (editing = null)}
        onedit={(changes) => edit(reply.id, changes)}
        onresolve={() => resolve(reply.id)}
        onreopen={() => reopen(reply.id)}
        onremove={() => {
          if (editing === reply.id) editing = null;
          remove(reply.id);
        }}
      />
    {/snippet}
    {#each open as reply (reply.id)}{@render row(
        reply,
      )}{:else}<p class="muted">No pending replies.</p>{/each}
    <!-- Only offered while something is completed; reopening the last one
         hides the list and its toggle together. -->
    {#if showCompleted && done.length}
      <div class="replies-completed" role="group" aria-label="Completed follow-ups">
        {#each done as reply (reply.id)}{@render row(reply)}{/each}
      </div>
    {/if}
    <button
      class="text-action"
      onclick={follow}
      aria-expanded={followOpen}
      aria-controls={followId}>Add follow-up</button
    >
    <div id={followId}>
      {#if followOpen}
        <ContactForm
          {people}
          kind="follow"
          {contact}
          {store}
          ondone={onfollowsave}
          oncancel={onfollowclose}
        />
      {/if}
    </div>
  </section>
  <section>
    <h3>Contact details</h3>
    {#if contact.organizations.length || methodKinds.some((kind) => contact[kind].length)}
      <dl>
        {#each methodKinds as kind}
          {@const Icon = icons[kind]}
          {#each contact[kind] as entry}
            <div>
              <dt>
                <Icon aria-hidden="true" />{entry.label ||
                  methodInfo[kind].name}
              </dt>
              <dd>
                {#if kind === "customFields"}{entry.value}{:else}<a
                    href={methodHref(kind, entry.value)}>{entry.value}</a
                  >{/if}
              </dd>
            </div>
          {/each}
        {/each}
        {#each contact.organizations as org}
          <div>
            <dt><Building2 /> Organisation</dt>
            <dd>
              {org.name}{#if org.department || org.title}<small
                  >{[org.title, org.department]
                    .filter(Boolean)
                    .join(" · ")}</small
                >{/if}
            </dd>
          </div>
        {/each}
      </dl>{:else}<p class="muted">No contact details added.</p>{/if}
  </section>
  {#if contact.addresses.length}
    <section>
      <h3>Addresses</h3>
      <dl>
        {#each contact.addresses as item}
          <div>
            <dt>{item.type || "Address"}</dt>
            <dd class="address-value">
              {formatAddress(item)}{#if item.start || item.end}<small
                  >{[
                    item.start && "From " + item.start,
                    item.end && "Until " + item.end,
                  ]
                    .filter(Boolean)
                    .join(" · ")}</small
                >{/if}
            </dd>
          </div>
        {/each}
      </dl>
    </section>
  {/if}
  {#if contact.birthdays.length}
    <section>
      <h3>Birthdays</h3>
      {#each contact.birthdays as birthday}<p>
          {formatBirthday(birthday)}
        </p>{/each}
    </section>
  {/if}
  {#if contact.significantDates.length}
    <section>
      <h3>Significant dates</h3>
      <dl>
        {#each contact.significantDates as item}
          <div>
            <dt>{item.label}</dt>
            <dd><time datetime={item.date}>{item.date}</time></dd>
          </div>
        {/each}
      </dl>
    </section>
  {/if}
  {#if contact.relatedPeople.length}
    <section>
      <h3>Related people</h3>
      {#each contact.relatedPeople as path (path)}
        {@const person = people.find(
          (item) => item.path === path || item.resourceName === path,
        )}
        {#if person}<div>
            <button class="text-action" onclick={() => onselect(person.path)}
              >{person.name}</button
            >
          </div>{:else}<p>{path}</p>{/if}
      {/each}
    </section>
  {/if}
  <section>
    <h3><NotebookPen /> Notes</h3>
    {#if contact.notes.trim()}<div class="notes">
        <MarkdownPreview
          class="contact-notes-preview"
          value={contact.notes}
          sourcePath={contact.path}
          htmlPolicy="safe"
        />
      </div>{:else}<p class="muted">No notes yet.</p>{/if}
  </section>
</div>
