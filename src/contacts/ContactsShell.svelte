<script lang="ts">
  import { tick, untrack } from "svelte";
  import { AppShell, AppShellController } from "@lapismd/design-core/shell";
  import * as ColumnCanvas from "@lapismd/design-core/shadcn/column-canvas";
  import { PanelToggle } from "@lapismd/design-core/shadcn/panel-toggle";
  import {
    Users,
    Star,
    ArrowUpRight,
    ArrowDownLeft,
    Search,
    X,
    Plus,
    Settings,
    Clock3,
    History,
    MessageSquare,
    FileText,
    Folder,
    ChevronRight,
    BookUser,
    CalendarClock,
  } from "@lucide/svelte";
  import type { OpenMarkdownSession } from "./ContactMarkdownEditor.svelte";
  import { primary } from "./person";
  import Avatar from "./Avatar.svelte";
  import ProfileColumn from "./ProfileColumn.svelte";
  import NavigationButton from "./NavigationButton.svelte";
  import GroupPicker from "./GroupPicker.svelte";
  import ContactForm, { formTitles, type FormKind } from "./ContactForm.svelte";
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
    openMarkdownSession,
    readVaultTags,
    initialPath = "",
    compact = false,
  }: {
    store: ContactsStore;
    openMarkdownSession: OpenMarkdownSession;
    readVaultTags: () => Promise<string[]>;
    initialPath?: string;
    compact?: boolean;
  } = $props();
  const shell = new AppShellController({ leftWidth: 216, rightWidth: 256 });
  const activityLabel = $derived(
    shell.right.closed ? "Show activity sidebar" : "Hide activity sidebar",
  );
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
  let form = $state<Exclude<FormKind, "follow"> | null>(null);
  let followOpen = $state(false);
  let showingForm = $state(true);
  let markdownOpen = $state(false);
  let formComponent = $state<ContactForm>();
  const activeForm = $derived(showingForm && !followOpen ? form : null);
  let followOpener: HTMLElement | null = null;
  let root: HTMLElement;
  let searchInput = $state<HTMLInputElement>();
  let opener: HTMLElement | null = null;
  function clearSearch() {
    search = "";
    searchInput?.focus();
  }
  const contacts = $derived.by(() => {
    void revision;
    return store.list();
  });
  const current = $derived(contacts.find((c) => c.path === selectedPath));
  const activityContact = $derived(
    form === "create" || form === "settings" ? undefined : current,
  );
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
  function openFollow() {
    if (!followOpen)
      followOpener =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    followOpen = true;
    mainStage();
    void tick().then(() =>
      root
        .querySelector<HTMLInputElement>(".follow-form input[name=topic]")
        ?.focus(),
    );
  }
  function dismissFollow() {
    followOpen = false;
    restoreFocus(followOpener);
  }
  function openForm(kind: Exclude<FormKind, "follow">) {
    followOpen = false;
    showingForm = true;
    if (form === kind) {
      void tick().then(() => formComponent?.focusFirstField());
      mainStage();
      return;
    }
    opener =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    form = kind;
    if (!selectedPath) canvas.select(0, kind);
    mainStage();
  }
  function dismissForm() {
    form = null;
    if (!selectedPath) canvas.clear();
    restoreFocus(opener);
  }
  function restoreFocus(trigger: HTMLElement | null) {
    void tick().then(() => {
      const target =
        trigger?.isConnected &&
        trigger.checkVisibility() &&
        (shell.mobile.resolvedMode !== "mobile" ||
          !trigger.closest("[data-ui-part=sidebar]"))
          ? trigger
          : (root.querySelector<HTMLElement>(
              '.profile [aria-expanded="false"]',
            ) ??
            root.querySelector<HTMLElement>('[aria-label="Close profile"]') ??
            root.querySelector<HTMLElement>(".new-contact"));
      target?.focus({ preventScroll: true });
    });
  }
  function profileChanged() {
    revision++;
    // Reopen saved fields from the latest contact unless the hidden form has edits.
    if (form === "edit" && !activeForm && !formComponent?.hasProfileEdits())
      form = null;
  }
  function select(path: string, focus = true) {
    markdownOpen = false;
    form = null;
    followOpen = false;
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
    form = null;
    followOpen = false;
    const previous = selectedPath;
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
    } else {
      dismissForm();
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
          <div class="finder">
            <Search aria-hidden="true" />
            <input
              aria-label="Search contacts"
              placeholder="Search contacts…"
              bind:this={searchInput}
              bind:value={search}
              oninput={() => {
                if (selectedPath || form) closeProfile(false);
              }}
            />
            {#if search}
              <button
                type="button"
                class="clear-search"
                aria-label="Clear contact search"
                onclick={clearSearch}><X aria-hidden="true" /></button
              >
            {/if}
          </div>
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
            {#if navCompact}
              <GroupPicker
                {groups}
                selected={filter.startsWith("group/") ? filter.slice(6) : ""}
                onselect={(group) => choose("group/" + group)}
              />
            {:else if groups.length}
              <p class="section-label">Groups</p>
              {#each groups as group (group)}
                <NavigationButton
                  compact={false}
                  icon={Folder}
                  label={group}
                  count={contacts.filter((person) =>
                    person.groups.includes(group),
                  ).length}
                  active={filter === "group/" + group}
                  onclick={() => choose("group/" + group)}
                />
              {/each}
            {/if}
          </div>
        </nav>
        {#if recentPeople.length && !navCompact}<p class="section-label">
            Recently viewed
          </p>
          {#each recentPeople as c}<button
              class="recent-person"
              onclick={() => select(c.path)}
              ><Avatar contact={c} />{c.name}</button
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
          onclick={() => openForm("settings")}
        />
      </AppShell.Sidebar.Footer>
    </AppShell.Sidebar>
    <AppShell.Main>
      <AppShell.Toolbar class="contacts-toolbar"
        ><AppShell.Sidebar.Toggle side="left" sidebarName="navigation" /><span
          class="crumb">Contacts <ChevronRight /> <strong>{title}</strong></span
        ><span class="spacer"></span>
        <button
          class="action primary new-contact"
          onclick={() => openForm("create")}><Plus /> New contact</button
        >
        {#if shell.mobile.resolvedMode === "mobile" || shell.isPanelConstrained(shell.getPanelId(shell.right))}
          <AppShell.Sidebar.Toggle side="right" sidebarName="activity" />
        {:else}
          <PanelToggle
            side="right"
            iconVariant="standard"
            size="icon-sm"
            expanded={!shell.right.closed}
            aria-label={activityLabel}
            title={activityLabel}
            onclick={() => shell.right.setClosed(!shell.right.closed)}
          />
        {/if}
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
            columnTitle={title}
            count={listed.length}
          >
            <ColumnCanvas.Header class="directory-header">
              <h1 {title}><ColumnCanvas.Title /></h1>
              <ColumnCanvas.Count
                >{listed.length}
                {listed.length === 1 ? "person" : "people"}</ColumnCanvas.Count
              >
            </ColumnCanvas.Header>
            <ColumnCanvas.Body class="directory-scroll"
              ><div class="directory-rows">
                {#each listed as person, i (person.path)}
                  {#if !i || listed[i - 1].name[0].toUpperCase() !== person.name[0].toUpperCase()}<p
                      class="letter"
                    >
                      {person.name[0].toUpperCase()}
                    </p>{/if}
                  {@const next = pending(person)[0]}
                  {@const org = primary(person.organizations)}
                  <ColumnCanvas.Item
                    class="person-row"
                    data-contact-path={person.path}
                    selected={selectedPath === person.path}
                    onclick={() => select(person.path)}
                  >
                    <span class="visually-hidden">Open </span><Avatar
                      contact={person}
                    /><span class="person-copy"
                      ><strong>{person.name}</strong
                      >{#if org?.title || org?.name}<small
                          >{[org?.title, org?.name]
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
                    {#if search}<button class="action" onclick={clearSearch}
                        >Clear search</button
                      >{/if}
                  </div>{/each}
              </div></ColumnCanvas.Body
            >
          </ColumnCanvas.Column>
          {#if form || current}
            <ColumnCanvas.Column
              id="profile"
              columnTitle={form === "create" || form === "settings"
                ? formTitles[form]
                : current?.name}
            >
              {#if current}
                {#key current.path}
                  <ProfileColumn
                    people={contacts}
                    {activeForm}
                    bind:markdownOpen
                    onshowprofile={() => {
                      showingForm = false;
                      followOpen = false;
                    }}
                    {followOpen}
                    {openMarkdownSession}
                    onselect={select}
                    onfollowclose={dismissFollow}
                    onfollowsave={() => {
                      revision++;
                      dismissFollow();
                    }}
                    contact={current}
                    {store}
                    onchange={profileChanged}
                    onedit={() => openForm("edit")}
                    onfollow={() =>
                      followOpen ? dismissFollow() : openFollow()}
                    onclose={() => closeProfile()}
                  />
                {/key}
              {/if}
              {#if form}
                {#if activeForm && activeForm !== "edit"}
                  <ColumnCanvas.Header
                    ><ColumnCanvas.Title /></ColumnCanvas.Header
                  >
                {/if}
                {#key form}
                  <ContactForm
                    people={contacts}
                    bind:this={formComponent}
                    kind={form}
                    hidden={!activeForm}
                    {readVaultTags}
                    {store}
                    contact={form === "create" || form === "settings"
                      ? undefined
                      : current}
                    ondone={saved}
                    oncancel={dismissForm}
                  />
                {/key}
              {/if}
            </ColumnCanvas.Column>
          {/if}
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
        ><History /><strong
          >{activityContact ? "Recent activity" : "Follow-ups"}</strong
        ></AppShell.Sidebar.Header
      >
      <AppShell.Sidebar.Body class="activity">
        {#if activityContact}
          <p class="section-label">{activityContact.name}</p>
          <ol class="timeline">
            {#each timeline(activityContact) as entry}<li>
                <span class="event-icon"><MessageSquare /></span>
                <div>
                  <strong>{entry.channel}</strong><small>{entry.date}</small
                  >{#if entry.note}<p>{entry.note}</p>{/if}
                </div>
              </li>{:else}<li class="muted">No interactions logged.</li>{/each}
          </ol>
          <section class="quick">
            <h3>Quick actions</h3>
            <button onclick={() => openForm("log")}
              ><MessageSquare /> Log contact <ChevronRight /></button
            ><button onclick={openFollow}
              ><CalendarClock /> Add follow-up <ChevronRight /></button
            ><button onclick={() => openForm("edit")}
              ><FileText /> Edit contact <ChevronRight /></button
            >
          </section>
        {:else}
          <p class="section-label">By due date</p>
          {#if outstanding.length}
            <ul class="follow-up-list">
              {#each outstanding as item}
                <li>
                  <button
                    class="queue-item"
                    onclick={() => select(item.person.path)}
                  >
                    <small>{item.person.name}</small><strong
                      >{item.reply.topic}</strong
                    >
                    <span class="due" class:late={item.reply.due < store.today}
                      >{dueLabel(item.reply.due, store.today)}</span
                    >
                  </button>
                </li>
              {/each}
            </ul>
          {:else}
            <p class="muted">No pending replies.</p>
          {/if}
        {/if}
      </AppShell.Sidebar.Body>
    </AppShell.Sidebar>
  </AppShell.Root>
</div>
