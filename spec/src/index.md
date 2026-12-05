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
- Legacy scalar email and phone fields migrate to ordered lists when a user edits the corresponding contact methods.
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

- The group field aligns with the other form fields and supports both existing and new names.
- The notes composer provides a rounded, theme-coloured editing surface without an inner focus ring and saves the body as Markdown.
- Saving valid raw Markdown refreshes the same contact at its original path.
- Invalid or stale drafts leave the stored file intact.

## LPC-REQ-005 — Sidebar navigation

**Requirement.** Desktop activity MUST open attached to the toolbar and support hiding and restoring the entire sidebar.

### Acceptance details

- Expanded navigation lists groups as filters and minimized navigation opens a keyboard-searchable Groups popover.
- Choosing a group filters the directory and dismisses any open picker.
- Mobile users can open activity from the toolbar and return to the profile.
- Hiding desktop activity gives its space to the canvas while preserving the current contact and independent navigation rail.

## LPC-REQ-004 — Directory review

**Requirement.** The package Storybook MUST present a responsive Contacts directory in Design Core AppShell and Column Canvas.

### Acceptance details

- Users can search and filter the directory, open a profile column, and inspect activity in the full-height right sidebar attached to the main toolbar outline.
- Closing a profile restores the directory selection context and keyboard focus.
- Contact editing, logging, follow-ups and settings operate on per-preview memory that resets on reload.
- Directory and profile scrollbars sit at their column borders while the contents retain their insets.

## LPC-REQ-007 — Profile header

**Requirement.** The profile MUST place its icon-only actions in the column header and group the contact's identity beside the avatar.

### Acceptance details

- The column title follows the selected contact’s name, with the profile name and subtitle beside the avatar and group tags below.
- The header provides labelled icons for favourite, contact details, Markdown mode and closing the profile.
- The source-code icon opens live Markdown editing and the open book returns to the profile after saving valid edits.
- Discarding a draft returns to the profile without changing the stored file.

## LPC-REQ-008 — Directory and profile presentation

**Requirement.** Contact actions and details MUST retain consistent presentation across the directory, activity sidebar and profile.

### Acceptance details

- The page toolbar offers New contact while the directory column header displays the active list name and people count.
- Email and telephone links retain the surrounding text style at rest and on hover.
- Read-only Markdown notes use the full profile content width and its background, with zero bottom padding.
- Activity follow-up rows have rounded hover highlights with a gap on each side of the separator.

## LPC-REQ-009 — Inline forms and optional contact details

**Requirement.** Contacts MUST support inline authoring with Design Core’s CV form controls.

### Acceptance details

- Create, edit, log and settings forms occupy the detail column until the user saves, cancels or navigates away.
- The CV form’s field rows and type chooser support adding, editing, reordering and removing labelled email addresses, phone numbers and HTTP(S) websites.
- Saving writes ordered `emails`, `phones` and `urls` lists for the populated methods.
- Cancel restores the previous view and its stored values.

## LPC-REQ-010 — Directory search control

**Requirement.** Directory search MUST support clearing the query in place.

### Acceptance details

- Focusing the search input leaves its interior free of a focus ring.
- A trailing clear button appears only while the query contains text.
- Clearing returns focus to the input and restores the active filter’s results.

## LPC-REQ-011 — Contact input focus

**Requirement.** The contact detail editor MUST highlight the individual focused input.

### Acceptance details

- Focus on an email, phone, URL or label leaves neighbouring fields unhighlighted.
- The highlight extends beyond the input on both inline edges without shifting the text or field layout.

## LPC-REQ-012 — Markdown editing modes

**Requirement.** Contact Markdown editing MUST use the owning Lapis application's Markdown editor extensions.

### Acceptance details

- Editing starts in live preview and offers a true source mode.
- Mode changes retain the document draft and its undo history.
- The editor receives the contact path and Contacts surface context in both modes.
- Both modes fill the column width with zero editor padding and no focus outline.

## LPC-REQ-013 — Follow-up disclosure

**Requirement.** Add follow-up MUST expand a form inside Pending replies.

### Acceptance details

- The profile and activity actions both reveal the form alongside existing follow-ups and contact details.
- The direction control shows both choices with “I owe a reply” initially selected.
- The due-date picker starts at the configured reply interval and offers Today, Tomorrow and a calendar.
- Save adds the reply and Cancel discards it, with either action collapsing the form.
