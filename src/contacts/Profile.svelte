<script lang="ts">
  import {
    Clock3,
    Check,
    Mail,
    Phone,
    Link as LinkIcon,
    Building2,
    TextCursorInput,
    NotebookPen,
    CornerDownLeft,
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
    dueLabel,
    directionLabel,
    pending,
    lastContact,
    timeline,
  } from "./model";
  let {
    people,
    contact,
    store,
    followOpen,
    onfollowclose,
    onfollowsave,
    resolve,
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
    onselect: (path: string) => void;
    follow: () => void;
  } = $props();
  const followId = $props.id();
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
    <h3>
      <CornerDownLeft /> Pending replies
      <span class="count">{open.length}</span>
    </h3>
    {#each open as reply (reply.id)}<div class="reply">
        <div>
          <small>{directionLabel(reply.direction)}</small><strong
            >{reply.topic}</strong
          ><span class="due" class:late={reply.due < today}
            >{dueLabel(reply.due, today)}</span
          >
        </div>
        <button
          class="action icon"
          aria-label={"Resolve " + reply.topic}
          title="Resolve follow-up"
          onclick={() => resolve(reply.id)}><Check /></button
        >
      </div>{:else}<p class="muted">No pending replies.</p>{/each}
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
