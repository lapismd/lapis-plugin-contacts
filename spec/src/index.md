# Contacts

## LPC-REQ-001 — Standalone preview

**Requirement.** The package MUST expose an inert first-party Contacts plugin while the frontend awaits review.

### Acceptance details

- Importing the runtime exposes the plugin class and its stable `contacts` ID.
- Preview fixtures and presentation dependencies stay outside the runtime entry point.

## LPC-REQ-002 — Contact documents

**Requirement.** Each person MUST have one Markdown file in the configured vault folder.

### Acceptance details

- Switching away from the default `/contacts` folder leaves existing files in place.
- YAML frontmatter holds profile fields, interactions and follow-ups above the freeform Markdown body.
- The latest dated interaction determines last contact, including when users enter older interactions later.

## LPC-REQ-003 — Independent follow-ups

**Requirement.** Contacts MUST track dated follow-ups separately for each person and direction.

### Acceptance details

- Each topic records who owes a reply, its opening date, deadline and optional resolution date.
- New topics use the configurable seven-calendar-day default or an explicit date.
- Display “Due today” on the deadline and elapsed calendar days overdue afterward.
- Closing a topic preserves other replies and the last-contact date.

## LPC-REQ-006 — Contact authoring

**Requirement.** Contact forms MUST use Design Core group chips and Markdown Composer, and the profile MUST offer in-place Mira source editing.

### Acceptance details

- The group field suggests existing names and accepts new ones.
- Saving composer text renders the note body as Markdown.
- Saving valid raw Markdown refreshes the same contact at its original path.
- Invalid or stale drafts leave the stored file intact.

## LPC-REQ-005 — Sidebar navigation

**Requirement.** Desktop activity MUST remain expanded against the toolbar, while contact navigation may collapse to a labelled icon rail.

### Acceptance details

- Groups opens a keyboard-searchable popover from either navigation width.
- Choosing a group filters the directory and dismisses the picker.
- Mobile users can open activity from the toolbar and return to the profile.

## LPC-REQ-004 — Directory review

**Requirement.** The package Storybook MUST present a responsive Contacts directory in Design Core AppShell and Column Canvas.

### Acceptance details

- Users can search and filter the directory, open a profile column, and inspect activity in the full-height right sidebar attached to the main toolbar outline.
- Closing a profile restores the directory selection context and keyboard focus.
- Contact editing, logging, follow-ups and settings operate on per-preview memory that resets on reload.
- The directory scrollbar sits at the column border while row content retains its inset.

## LPC-REQ-007 — Profile header

**Requirement.** The profile MUST place its icon-only actions in the column header and group the contact's identity beside the avatar.

### Acceptance details

- The name and subtitle appear to the right of the avatar with group tags on a separate row below.
- The header provides labelled icons for favourite, contact details, Markdown mode and closing the profile.
- The pencil opens Markdown source and the open book returns to the profile after saving valid edits.
- Discarding a draft returns to the profile without changing the stored file.
