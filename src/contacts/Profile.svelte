<script lang="ts">
  import {
    Clock3,
    Check,
    Mail,
    Phone,
    Building2,
    NotebookPen,
    CornerDownLeft,
  } from "@lucide/svelte";
  import { MarkdownPreview } from "@lapismd/mira/preview";
  import Avatar from "./Avatar.svelte";
  import {
    type Contact,
    dueLabel,
    directionLabel,
    pending,
    lastContact,
    timeline,
  } from "./model";
  let {
    contact,
    today,
    resolve,
    follow,
  }: {
    contact: Contact;
    today: string;
    resolve: (id: string) => void;
    follow: () => void;
  } = $props();
  const open = $derived(pending(contact));
  const last = $derived(timeline(contact)[0]);
</script>

<div class="profile">
  <header class="identity">
    <Avatar name={contact.name} large />
    <div class="identity-text">
      <h2>{contact.name}</h2>
      {#if contact.role || contact.organisation}
        <p class="subtitle">
          {[contact.role, contact.organisation].filter(Boolean).join(" · ")}
        </p>
      {/if}
    </div>
    {#if contact.groups.length}
      <div class="tags">
        {#each contact.groups as group}<span>{group}</span>{/each}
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
    <button class="text-action" onclick={follow}>Add follow-up</button>
  </section>
  <section>
    <h3>Contact details</h3>
    {#if contact.email || contact.phone || contact.organisation}<dl>
        {#if contact.email}<div>
            <dt><Mail /> Email</dt>
            <dd>
              <a
                href={"mailto:" +
                  encodeURIComponent(contact.email.trim()).replaceAll(
                    "%40",
                    "@",
                  )}>{contact.email}</a
              >
            </dd>
          </div>{/if}
        {#if contact.phone}<div>
            <dt><Phone /> Phone</dt>
            <dd>
              <a
                href={"tel:" +
                  contact.phone.replace(/[\s().-]/g, "").replaceAll("#", "%23")}
                >{contact.phone}</a
              >
            </dd>
          </div>{/if}
        {#if contact.organisation}<div>
            <dt><Building2 /> Organisation</dt>
            <dd>{contact.organisation}</dd>
          </div>{/if}
      </dl>{:else}<p class="muted">No contact details added.</p>{/if}
  </section>
  <section>
    <h3><NotebookPen /> Notes</h3>
    {#if contact.notes.trim()}<div class="notes">
        <MarkdownPreview
          value={contact.notes}
          sourcePath={contact.path}
          htmlPolicy="safe"
        />
      </div>{:else}<p class="muted">No notes yet.</p>{/if}
  </section>
</div>
