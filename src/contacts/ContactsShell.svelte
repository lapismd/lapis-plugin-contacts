<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { AppShell, AppShellController } from "@lapismd/design-core/shell";
  import * as ColumnCanvas from "@lapismd/design-core/shadcn/column-canvas";
  import { TagList } from "@lapismd/design-core/shadcn/tag-list";
  import * as Popover from "@lapismd/design-core/shadcn/popover";
  import * as Select from "@lapismd/design-core/shadcn/select";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import {
    FilterBuilder,
    createFilterState,
    filterConditionCount,
  } from "@lapismd/design-core/shadcn/filter-builder";
  import { PanelToggle } from "@lapismd/design-core/shadcn/panel-toggle";
  import {
    Users,
    Star,
    ArrowUpRight,
    ArrowDownLeft,
    Search,
    X,
    Plus,
    Clock3,
    History,
    MessageSquare,
    FileText,
    Folder,
    ChevronRight,
    CalendarClock,
    ListFilter,
    ArrowDownNarrowWide,
    ArrowUpWideNarrow,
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
  import {
    DRAG_THRESHOLD,
    dropTargetId,
    parseDropTarget,
    resolveSelection,
    selectionMode,
    type DropTarget,
  } from "./contact-selection";
  import {
    contactFilterFields,
    defaultDirection,
    groupToneMap,
    matchesFilter,
    sortContacts,
    sortOptions,
    type SortDirection,
    type SortKey,
  } from "./contact-list-view";
  // The registry logo, so the app matches its listing in both themes.
  import logoLight from "../../registry-assets/icon-light.png";
  import logoDark from "../../registry-assets/icon-dark.png";
  import "./contacts.css";
  let {
    store,
    openMarkdownSession,
    readVaultTags,
    initialPath = "",
    compact = false,
    embedded = false,
    startFilter = "all",
    startSort,
    startActivityOpen = true,
    revealPath,
  }: {
    store: ContactsStore;
    openMarkdownSession: OpenMarkdownSession;
    readVaultTags: () => Promise<string[]>;
    initialPath?: string;
    compact?: boolean;
    /** True inside a host workspace, which already provides the page's main landmark. */
    embedded?: boolean;
    /** The list shown first, from the plugin's default list setting. */
    startFilter?: string;
    /** The initial ordering, from the plugin's sort settings. */
    startSort?: { key: SortKey; direction: SortDirection };
    /** Whether the activity sidebar starts open. */
    startActivityOpen?: boolean;
    /**
     * Reveals a vault folder in the file explorer. In Lapis this runs the
     * `lapis-file-explorer:reveal-path` command with the folder path.
     */
    revealPath?: (path: string) => void;
  } = $props();
  const shell = new AppShellController({ leftWidth: 216, rightWidth: 256 });
  untrack(() => !startActivityOpen && shell.right.setClosed(true));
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
    filter = $state(untrack(() => startFilter)),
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
  // Refresh when the store reports changes made outside this shell.
  onMount(() => store.subscribe?.(() => revision++));
  const contacts = $derived.by(() => {
    void revision;
    return store.list();
  });
  const current = $derived(contacts.find((c) => c.path === selectedPath));
  const activityContact = $derived(
    form === "create" ? undefined : current,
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
  // Filter and sort, as the canvas table does: FilterBuilder in a popover.
  let listFilter = $state(createFilterState());
  let sortKey = $state<SortKey>(untrack(() => startSort?.key ?? "name"));
  let sortDirection = $state<SortDirection>(
    untrack(() => startSort?.direction ?? "asc"),
  );
  const filterCount = $derived(filterConditionCount(listFilter));
  const filterFields = $derived(contactFilterFields(groups));
  const groupTones = $derived(groupToneMap(groups));
  const sortLabel = $derived(
    sortOptions.find((option) => option.value === sortKey)!.label,
  );
  const listed = $derived(
    sortContacts(
      contacts.filter(
        (c) =>
          matches(c, filter, search) &&
          matchesFilter(c, listFilter, store.today),
      ),
      sortKey,
      sortDirection,
      store.today,
    ),
  );

  // Multi-select and drag to the sidebar, as in lapis-plugin-tasks.
  let selection = $state<string[]>([]);
  let anchor = $state<string | null>(null);
  /** Paths shown as selected: the open contact plus any multi-selection. */
  const marked = $derived(
    new Set(selection.length ? selection : selectedPath ? [selectedPath] : []),
  );
  let press: { path: string; x: number; y: number; id: number } | null = null;
  let drag = $state<{
    paths: string[];
    x: number;
    y: number;
    target: string | null;
  } | null>(null);
  let suppressClick = false;
  let announcement = $state("");
  const dragLabel = $derived.by(() => {
    if (!drag) return "";
    if (drag.paths.length > 1) return `${drag.paths.length} contacts`;
    return contacts.find((c) => c.path === drag!.paths[0])?.name ?? "1 contact";
  });

  function clickRow(event: MouseEvent, path: string) {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    const mode = selectionMode(event);
    const next = resolveSelection(
      listed.map((c) => c.path),
      selection.length ? selection : selectedPath ? [selectedPath] : [],
      anchor ?? selectedPath ?? null,
      path,
      mode,
    );
    selection = next.ids;
    anchor = next.anchor;
    if (mode === "replace") select(path);
  }
  function pressRow(event: PointerEvent, path: string) {
    // Touch keeps scrolling; mouse and pen drag. Modifier clicks only select.
    if (event.button !== 0 || event.pointerType === "touch") return;
    if (event.shiftKey || event.metaKey || event.ctrlKey) return;
    press = { path, x: event.clientX, y: event.clientY, id: event.pointerId };
  }
  function targetAt(x: number, y: number) {
    const element = root.ownerDocument
      .elementFromPoint(x, y)
      ?.closest<HTMLElement>("[data-contact-drop]");
    return parseDropTarget(element?.dataset.contactDrop) ? element!.dataset.contactDrop! : null;
  }
  function movePointer(event: PointerEvent) {
    if (!press || event.pointerId !== press.id) return;
    if (!drag) {
      if (
        Math.hypot(event.clientX - press.x, event.clientY - press.y) <
        DRAG_THRESHOLD
      )
        return;
      // Dragging a selected row carries the whole selection; another row goes alone.
      const paths = marked.has(press.path)
        ? listed.map((c) => c.path).filter((p) => marked.has(p))
        : [press.path];
      drag = { paths, x: 0, y: 0, target: null };
      root.ownerDocument.getSelection()?.removeAllRanges();
    }
    event.preventDefault();
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.target = targetAt(event.clientX, event.clientY);
  }
  function releasePointer(event: PointerEvent) {
    if (!press || event.pointerId !== press.id) return;
    press = null;
    if (!drag) return;
    const done = drag;
    drag = null;
    suppressClick = true;
    // A click only follows a release over the pressed row; clear the flag otherwise.
    setTimeout(() => (suppressClick = false));
    const target = parseDropTarget(done.target ?? undefined);
    if (target) fileContacts(done.paths, target);
  }
  function cancelDrag() {
    press = null;
    drag = null;
  }
  async function fileContacts(paths: string[], target: DropTarget) {
    const people = contacts.filter((c) => paths.includes(c.path));
    let changed: number;
    try {
      changed = await store.file(people, target);
    } catch (e) {
      announcement = e instanceof Error ? e.message : String(e);
      return;
    }
    revision++;
    const where =
      target.kind === "favourites" ? "Favourites" : target.group;
    const count =
      people.length === 1 ? people[0].name : `${people.length} contacts`;
    announcement =
      changed === people.length
        ? `Added ${count} to ${where}`
        : changed
          ? `Added ${changed} of ${count} to ${where}; the rest were already there`
          : `${count} already in ${where}`;
  }
  function dropProps(target: DropTarget) {
    const id = dropTargetId(target);
    return {
      "data-contact-drop": id,
      "data-drop-active": drag?.target === id ? "true" : undefined,
    };
  }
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
    selection = [path];
    anchor = path;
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
    selection = [];
    anchor = null;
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

<svelte:window
  onpointermove={movePointer}
  onpointerup={releasePointer}
  onpointercancel={cancelDrag}
  onkeydown={(event) => {
    if (event.key !== "Escape") return;
    if (drag) cancelDrag();
    else if (selection.length > 1) selection = [];
  }}
/>
<div
  class="contacts"
  class:compact
  class:contacts-dragging={!!drag}
  bind:this={root}
>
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
        <span class="brand"
          ><img class="brand-logo-light" src={logoLight} alt="" /><img
            class="brand-logo-dark"
            src={logoDark}
            alt=""
          /></span
        >{#if !navCompact}<strong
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
              {...nav.key === "favourites"
                ? dropProps({ kind: "favourites" })
                : {}}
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
                  {...dropProps({ kind: "group", group })}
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
        element={embedded ? "section" : "main"}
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
                >{#if selection.length > 1}{`${selection.length} selected · `}{/if}{listed.length}
                {listed.length === 1 ? "person" : "people"}</ColumnCanvas.Count
              >
              <ColumnCanvas.HeaderActions>
                <Popover.Root>
                  <Popover.Trigger>
                    {#snippet child({ props })}
                      <Button
                        {...props}
                        variant="ghost"
                        size="icon-sm"
                        class="directory-filter"
                        aria-label={filterCount
                          ? `Filter and sort contacts, ${filterCount} filter${filterCount === 1 ? "" : "s"}`
                          : "Filter and sort contacts"}
                        title="Filter and sort"
                        data-filter-active={filterCount > 0 ||
                          sortKey !== "name" ||
                          undefined}
                        ><ListFilter aria-hidden="true" />{#if filterCount}<span
                            class="directory-filter-count"
                            aria-hidden="true">{filterCount}</span
                          >{/if}</Button
                      >
                    {/snippet}
                  </Popover.Trigger>
                  <Popover.Content
                    class="directory-filter-popover"
                    align="end"
                    role="dialog"
                    aria-label="Filter and sort contacts"
                  >
                    <div class="directory-sort">
                      <span id="directory-sort-label">Sort by</span>
                      <Select.Root
                        type="single"
                        value={sortKey}
                        onValueChange={(value) => {
                          sortKey = value as SortKey;
                          sortDirection = defaultDirection[sortKey];
                        }}
                      >
                        <Select.Trigger
                          size="sm"
                          aria-labelledby="directory-sort-label"
                          >{sortLabel}</Select.Trigger
                        >
                        <Select.Content>
                          {#each sortOptions as option (option.value)}
                            <Select.Item value={option.value}
                              >{option.label}</Select.Item
                            >
                          {/each}
                        </Select.Content>
                      </Select.Root>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={sortDirection === "asc"
                          ? "Ascending, switch to descending"
                          : "Descending, switch to ascending"}
                        title={sortDirection === "asc" ? "Ascending" : "Descending"}
                        onclick={() =>
                          (sortDirection =
                            sortDirection === "asc" ? "desc" : "asc")}
                        >{#if sortDirection === "asc"}<ArrowDownNarrowWide
                            aria-hidden="true"
                          />{:else}<ArrowUpWideNarrow
                            aria-hidden="true"
                          />{/if}</Button
                      >
                    </div>
                    <FilterBuilder
                      fields={filterFields}
                      value={listFilter}
                      onValueChange={(next) => (listFilter = next)}
                      aria-label="Contact filters"
                    />
                  </Popover.Content>
                </Popover.Root>
              </ColumnCanvas.HeaderActions>
            </ColumnCanvas.Header>
            <ColumnCanvas.Body class="directory-scroll"
              ><div class="directory-rows">
                {#each listed as person, i (person.path)}
                  {#if sortKey === "name" && (!i || listed[i - 1].name[0].toUpperCase() !== person.name[0].toUpperCase())}<p
                      class="letter"
                    >
                      {person.name[0].toUpperCase()}
                    </p>{/if}
                  {@const next = pending(person)[0]}
                  {@const org = primary(person.organizations)}
                  <!-- The row button spans the line; group chips sit over its
                       middle column, outside it, since their +N overflow is
                       itself a button. -->
                  <div class="person-line">
                    <ColumnCanvas.Item
                      class="person-row"
                      data-contact-path={person.path}
                      data-dragging={drag?.paths.includes(person.path)
                        ? "true"
                        : undefined}
                      selected={marked.has(person.path)}
                      onclick={(event) => clickRow(event, person.path)}
                      onpointerdown={(event) => pressRow(event, person.path)}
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
                      ><span class="person-groups-slot"></span
                      >{#if person.favourite}<Star
                          class="row-favourite"
                          fill="currentColor"
                          role="img"
                          aria-label="Favourite"
                        />{:else}<span></span>{/if}<ChevronRight
                        class="row-arrow"
                      />
                    </ColumnCanvas.Item>
                    {#if person.groups.length}
                      <TagList
                        class="person-groups"
                        label={`Groups for ${person.name}`}
                        tags={person.groups.map((group) => ({
                          id: group,
                          label: group,
                          tone: groupTones.get(group) ?? "neutral",
                        }))}
                      />
                    {/if}
                  </div>
                {:else}<div class="empty">
                    <Users />
                    <h2>
                      {search || filterCount
                        ? "No matching contacts"
                        : "No contacts here"}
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
              columnTitle={form === "create"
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
                    onrevealpath={revealPath}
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
                    contact={form === "create" ? undefined : current}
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
  {#if drag}
    <div
      class="contact-drag-preview"
      style:translate={`${drag.x + 12}px ${drag.y + 12}px`}
      aria-hidden="true"
    >
      <Users />{dragLabel}
    </div>
  {/if}
  <p class="visually-hidden" role="status">{announcement}</p>
</div>
