<script lang="ts">
  import { tick, untrack } from "svelte";
  import { AppShell, AppShellController } from "@lapismd/design-core/shell";
  import * as ColumnCanvas from "@lapismd/design-core/shadcn/column-canvas";
  import {
    Users,
    Star,
    ArrowUpRight,
    ArrowDownLeft,
    Search,
    Plus,
    Settings,
    Clock3,
    History,
    X,
    MessageSquare,
    FileText,
    ChevronRight,
    BookUser,
    CalendarClock,
  } from "@lucide/svelte";
  import Avatar from "./Avatar.svelte";
  import RawContactEditor from "./RawContactEditor.svelte";
  import Profile from "./Profile.svelte";
  import NavigationButton from "./NavigationButton.svelte";
  import GroupPicker from "./GroupPicker.svelte";
  import ContactForm from "./ContactForm.svelte";
  import {
    matches,
    pending,
    lastContact,
    dueLabel,
    timeline,
    type ContactsStore,
  } from "./model";
  import "./contacts.css";
  let {
    store,
    initialPath = "",
    compact = false,
  }: {
    store: ContactsStore;
    initialPath?: string;
    compact?: boolean;
  } = $props();
  const shell = new AppShellController({ leftWidth: 216, rightWidth: 256 });
  const navCompact = $derived(
    shell.mobile.resolvedMode === "desktop" &&
      shell.left.collapsed &&
      !shell.left.previewed,
  );
  const canvas = ColumnCanvas.createColumnCanvasController({
    columns: {
      directory: {
        defaultWidth: 410,
        minWidth: 265,
        pathLevel: 0,
        resizable: true,
      },
      profile: {
        defaultWidth: 430,
        minWidth: 290,
        pathLevel: 1,
        resizable: true,
      },
    },
    initialPath: untrack(() => (initialPath ? [initialPath] : [])),
  });
  let selectedPath = $state(untrack(() => initialPath)),
    filter = $state("all"),
    search = $state(""),
    revision = $state(0);
  let recent = $state<string[]>(
    untrack(() => (initialPath ? [initialPath] : [])),
  );
  let form = $state<"create" | "edit" | "log" | "follow" | "settings" | null>(
    null,
  );
  let rawPath = $state("");
  let root: HTMLElement;
  const contacts = $derived.by(() => {
    void revision;
    return store.list();
  });
  const current = $derived(contacts.find((c) => c.path === selectedPath));
  const groups = $derived(
    [...new Set(contacts.flatMap((c) => c.groups))].sort(),
  );
  const navigation = [
    { key: "all", title: "All contacts", icon: Users },
    { key: "favourites", title: "Favourites", icon: Star },
    { key: "mine", title: "I owe a reply", icon: ArrowUpRight },
    { key: "theirs", title: "Waiting on them", icon: ArrowDownLeft },
  ];
  const title = $derived(
    navigation.find((n) => n.key === filter)?.title ?? filter.slice(6),
  );
  const listed = $derived(contacts.filter((c) => matches(c, filter, search)));
  const outstanding = $derived(
    contacts
      .flatMap((c) => pending(c).map((reply) => ({ person: c, reply })))
      .sort((a, b) => a.reply.due.localeCompare(b.reply.due)),
  );
  const recentPeople = $derived(
    recent.map((p) => contacts.find((c) => c.path === p)).filter((c) => !!c),
  );
  function mainStage() {
    if (shell.mobile.resolvedMode === "mobile") shell.mobile.showMain(false);
  }
  function select(path: string, focus = true) {
    if (selectedPath !== path) rawPath = "";
    selectedPath = path;
    if (!canvas.isSelected(0, path)) canvas.select(0, path);
    mainStage();
    recent = [path, ...recent.filter((p) => p !== path)].slice(0, 5);
    if (focus)
      void tick().then(() =>
        root
          .querySelector<HTMLButtonElement>('[aria-label="Close profile"]')
          ?.focus({ preventScroll: true }),
      );
  }
  function closeProfile(focus = true) {
    const previous = selectedPath;
    rawPath = "";
    selectedPath = "";
    canvas.clear();
    if (focus)
      void tick().then(() =>
        root
          .querySelector<HTMLButtonElement>(
            '[data-contact-path="' + CSS.escape(previous) + '"]',
          )
          ?.focus({ preventScroll: true }),
      );
  }
  function choose(key: string) {
    filter = key;
    closeProfile(false);
    mainStage();
  }
  function saved(path?: string) {
    const action = form;
    form = null;
    revision++;
    if (
      action === "settings" &&
      !store.list().some((c) => c.path === selectedPath)
    ) {
      closeProfile(false);
      filter = "all";
    }
    if (path) {
      if (action === "create") {
        filter = "all";
        search = "";
      }
      select(path);
    }
  }
</script>

<div class="contacts" class:compact bind:this={root}>
  <AppShell.Root
    controller={shell}
    displayMode={compact ? "mobile" : "auto"}
    mobileBreakpoint={820}
    desktopMinMainWidth={300}
    class="contacts-shell"
  >
    <AppShell.Sidebar
      side="left"
      label="Contact navigation"
      mobileLabel="Navigation"
      resizeLabel="Resize contact navigation"
    >
      <AppShell.Sidebar.Header
        class={navCompact
          ? "rail-header nav-header compact-header"
          : "rail-header nav-header"}
      >
        <span class="brand"><BookUser /></span>{#if !navCompact}<strong
            >Contacts</strong
          >{/if}
      </AppShell.Sidebar.Header>
      <AppShell.Sidebar.Body
        class={navCompact ? "rail-body compact-nav" : "rail-body"}
      >
        {#if navCompact}
          <NavigationButton
            compact
            icon={Search}
            label="Search contacts"
            onclick={async () => {
              shell.left.expand();
              await tick();
              root.querySelector<HTMLInputElement>(".finder input")?.focus();
            }}
          />
        {:else}
          <label class="finder"
            ><Search /><input
              aria-label="Search contacts"
              placeholder="Search contacts…"
              bind:value={search}
              oninput={() => {
                if (selectedPath) closeProfile(false);
              }}
            /></label
          >
        {/if}
        <nav aria-label="Directory filters">
          {#if !navCompact}<p class="section-label">Directory</p>{/if}
          {#each navigation as nav}
            <NavigationButton
              compact={navCompact}
              label={nav.title}
              icon={nav.icon}
              active={filter === nav.key}
              count={contacts.filter((c) => matches(c, nav.key, "")).length}
              onclick={() => choose(nav.key)}
            />
          {/each}
          <div class="group-trigger">
            <GroupPicker
              {groups}
              selected={filter.startsWith("group/") ? filter.slice(6) : ""}
              compact={navCompact}
              onselect={(group) => choose("group/" + group)}
            />
          </div>
        </nav>
        {#if recentPeople.length && !navCompact}<p class="section-label">
            Recently viewed
          </p>
          {#each recentPeople as c}<button
              class="recent-person"
              onclick={() => select(c.path)}
              ><Avatar name={c.name} />{c.name}</button
            >{/each}
        {/if}
      </AppShell.Sidebar.Body>
      <AppShell.Sidebar.Footer
        class={navCompact ? "rail-footer compact-nav" : "rail-footer"}
      >
        <NavigationButton
          compact={navCompact}
          label="Settings"
          icon={Settings}
          onclick={() => (form = "settings")}
        />
      </AppShell.Sidebar.Footer>
    </AppShell.Sidebar>
    <AppShell.Main>
      <AppShell.Toolbar class="contacts-toolbar"
        ><AppShell.Sidebar.Toggle side="left" sidebarName="navigation" /><span
          class="crumb">Contacts <ChevronRight /> <strong>{title}</strong></span
        ><span class="spacer"></span>
        {#if shell.mobile.resolvedMode === "mobile"}<AppShell.Sidebar.Toggle
            side="right"
            sidebarName="activity"
          />{/if}
      </AppShell.Toolbar>
      <AppShell.Body
        layout="regions"
        label="Contacts workspace"
        class="contacts-body"
      >
        <ColumnCanvas.Root
          controller={canvas}
          class="contacts-canvas"
          aria-label="Contact directory and profile"
          compactBreakpoint={610}
        >
          <ColumnCanvas.Column
            id="directory"
            columnTitle="Directory"
            count={listed.length}
          >
            <ColumnCanvas.Header
              ><ColumnCanvas.Title>Directory</ColumnCanvas.Title
              ><ColumnCanvas.Count /><ColumnCanvas.HeaderActions
                ><button
                  class="action primary"
                  onclick={() => (form = "create")}><Plus /> New contact</button
                ></ColumnCanvas.HeaderActions
              ></ColumnCanvas.Header
            >
            <ColumnCanvas.Body class="directory-scroll"
              ><div class="directory-rows">
                <div class="list-heading">
                  <h1>{title}</h1>
                  <small
                    >{listed.length}
                    {listed.length === 1 ? "person" : "people"}</small
                  >
                </div>
                {#each listed as person, i (person.path)}
                  {#if !i || listed[i - 1].name[0].toUpperCase() !== person.name[0].toUpperCase()}<p
                      class="letter"
                    >
                      {person.name[0].toUpperCase()}
                    </p>{/if}
                  {@const next = pending(person)[0]}
                  <ColumnCanvas.Item
                    class="person-row"
                    data-contact-path={person.path}
                    selected={selectedPath === person.path}
                    onclick={() => select(person.path)}
                  >
                    <span class="visually-hidden">Open </span><Avatar
                      name={person.name}
                    /><span class="person-copy"
                      ><strong>{person.name}</strong
                      >{#if person.role || person.organisation}<small
                          >{[person.role, person.organisation]
                            .filter(Boolean)
                            .join(" · ")}</small
                        >{/if}<span class="row-status"
                        ><Clock3 />{lastContact(
                          person,
                          store.today,
                        )}{#if next}<span
                            class="due"
                            class:late={next.due < store.today}
                            >{dueLabel(next.due, store.today)}</span
                          >{/if}</span
                      ></span
                    ><ChevronRight class="row-arrow" />
                  </ColumnCanvas.Item>
                {:else}<div class="empty">
                    <Users />
                    <h2>
                      {search ? "No matching contacts" : "No contacts here"}
                    </h2>
                    <p>
                      {search
                        ? "Try another name, organisation, or group."
                        : "Contacts in this view will appear here."}
                    </p>
                    {#if search}<button
                        class="action"
                        onclick={() => (search = "")}>Clear search</button
                      >{/if}
                  </div>{/each}
              </div></ColumnCanvas.Body
            >
          </ColumnCanvas.Column>
          {#if current}<ColumnCanvas.Column
              id="profile"
              columnTitle="Contact profile"
              ><ColumnCanvas.Header
                ><ColumnCanvas.Title>Contact profile</ColumnCanvas.Title
                ><ColumnCanvas.HeaderActions
                  ><button
                    class="action icon"
                    aria-label="Close profile"
                    onclick={() => closeProfile()}><X /></button
                  ></ColumnCanvas.HeaderActions
                ></ColumnCanvas.Header
              >
              <ColumnCanvas.Body
                >{#if rawPath === current.path}
                  <RawContactEditor
                    path={current.path}
                    source={store.source(current.path)}
                    oncancel={() => (rawPath = "")}
                    onsave={(draft, initial) => {
                      if (current) {
                        store.replaceSource(current.path, draft, initial);
                        revision++;
                        rawPath = "";
                      }
                    }}
                  />
                {:else}
                  <Profile
                    editRaw={() => {
                      if (current) rawPath = current.path;
                    }}
                    contact={current}
                    today={store.today}
                    edit={() => (form = "edit")}
                    follow={() => (form = "follow")}
                    favourite={() => {
                      if (current) {
                        store.save(
                          { ...current, favourite: !current.favourite },
                          current,
                        );
                        revision++;
                      }
                    }}
                    resolve={(id) => {
                      if (current) {
                        store.resolve(current, id);
                        revision++;
                      }
                    }}
                  />{/if}</ColumnCanvas.Body
              >
            </ColumnCanvas.Column>{/if}
        </ColumnCanvas.Root>
      </AppShell.Body>
    </AppShell.Main>
    <AppShell.Sidebar
      side="right"
      variant="attached"
      label="Activity sidebar"
      mobileLabel="Activity"
      resizeLabel="Resize activity"
    >
      <AppShell.Sidebar.Header class="rail-header"
        ><History /><strong>{current ? "Recent activity" : "Follow-ups"}</strong
        ></AppShell.Sidebar.Header
      >
      <AppShell.Sidebar.Body class="activity">
        {#if current}
          <p class="section-label">{current.name}</p>
          <ol class="timeline">
            {#each timeline(current) as entry}<li>
                <span class="event-icon"><MessageSquare /></span>
                <div>
                  <strong>{entry.channel}</strong><small>{entry.date}</small
                  >{#if entry.note}<p>{entry.note}</p>{/if}
                </div>
              </li>{:else}<li class="muted">No interactions logged.</li>{/each}
          </ol>
          <section class="quick">
            <h3>Quick actions</h3>
            <button onclick={() => (form = "log")}
              ><MessageSquare /> Log contact <ChevronRight /></button
            ><button onclick={() => (form = "follow")}
              ><CalendarClock /> Add follow-up <ChevronRight /></button
            ><button onclick={() => (form = "edit")}
              ><FileText /> Edit contact <ChevronRight /></button
            >
          </section>
        {:else}
          <p class="section-label">By due date</p>
          {#each outstanding as item}<button
              class="queue-item"
              onclick={() => select(item.person.path)}
              ><small>{item.person.name}</small><strong
                >{item.reply.topic}</strong
              ><span class="due" class:late={item.reply.due < store.today}
                >{dueLabel(item.reply.due, store.today)}</span
              ></button
            >{:else}<p class="muted">No pending replies.</p>{/each}
        {/if}
      </AppShell.Sidebar.Body>
    </AppShell.Sidebar>
  </AppShell.Root>
  {#if form}<ContactForm
      kind={form}
      {store}
      contact={form === "create" ? undefined : current}
      ondone={saved}
      oncancel={() => (form = null)}
    />{/if}
</div>
