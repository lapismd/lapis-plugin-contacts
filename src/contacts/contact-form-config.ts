import {
  createFormController,
  defineFormConfig,
} from "@lapismd/design-core/forms/core";
import type {
  ContactAddress,
  ContactFields,
  SignificantDate,
} from "./contact-fields";

import {
  birthdayDraftLabel,
  type Organization,
  type BirthdayDraft,
} from "./person";

const address = defineFormConfig<ContactAddress>()({
  id: "contact-address",
  fields: {
    type: { kind: "text", label: "Address label", placeholder: "e.g. Home" },
    streetAddress: { kind: "textarea", label: "Street address", rows: 2 },
    city: { kind: "text", label: "City" },
    region: { kind: "text", label: "Region" },
    postalCode: { kind: "text", label: "Postal code" },
    country: { kind: "text", label: "Country" },
    formattedValue: { kind: "textarea", label: "Formatted address" },
    start: { kind: "date", label: "Start date" },
    end: { kind: "date", label: "End date" },
  },
});

const significantDate = defineFormConfig<SignificantDate>()({
  id: "contact-significant-date",
  fields: {
    label: { kind: "text", label: "Date label", placeholder: "e.g. Birthday" },
    date: { kind: "date", label: "Date" },
  },
});

const organization = defineFormConfig<Organization>()({
  id: "contact-organization",
  fields: {
    name: { kind: "text", label: "Organisation" },
    title: { kind: "text", label: "Job title" },
    department: { kind: "text", label: "Department" },
  },
});
const birthday = defineFormConfig<BirthdayDraft>()({
  id: "contact-birthday",
  fields: {
    month: { kind: "text", inputType: "number", label: "Month" },
    day: { kind: "text", inputType: "number", label: "Day" },
    year: { kind: "text", inputType: "number", label: "Year (optional)" },
    text: { kind: "text", label: "Birthday description" },
  },
});

export type ContactHistory = Pick<
  ContactFields,
  "addresses" | "significantDates"
> & { organizations: Organization[]; birthdays: BirthdayDraft[] };

export const contactHistoryGroups = [
  "addresses",
  "organizations",
  "birthdays",
  "significantDates",
] as const satisfies readonly (keyof ContactHistory)[];

/**
 * A history form controller with only the groups that have entries open.
 * Collapses through the controller: design-core's `defaultOpen: false`
 * keeps a group shut for good (`isDisclosureOpen` ignores toggles).
 */
export function contactHistoryController(history: ContactHistory) {
  const controller = createFormController<ContactHistory>({
    defaultValues: history,
  });
  for (const id of contactHistoryGroups)
    if (!history[id].length)
      controller.toggleDisclosure(`${contactHistoryForm.id}:group:${id}`);
  return controller;
}

export const contactHistoryForm = defineFormConfig<ContactHistory>()({
  id: "contact-history",
  groups: {
    addresses: { title: "Addresses", collapsible: true },
    organizations: { title: "Organisations", collapsible: true },
    birthdays: { title: "Birthdays", collapsible: true },
    significantDates: { title: "Significant dates", collapsible: true },
  },
  fields: {
    addresses: {
      kind: "array",
      group: "addresses",
      label: "Addresses",
      showLabel: false,
      presentation: "sections",
      addLabel: "Add address",
      createItem: () => ({ streetAddress: "" }),
      itemConfig: address,
      itemTitle: ({ item, index }) => item.type || `Address ${index + 1}`,
    },
    organizations: {
      kind: "array",
      group: "organizations",
      label: "Organisations",
      showLabel: false,
      presentation: "sections",
      addLabel: "Add organisation",
      createItem: () => ({ name: "" }),
      itemConfig: organization,
      itemTitle: ({ item, index }) => item.name || `Organisation ${index + 1}`,
    },
    birthdays: {
      kind: "array",
      group: "birthdays",
      label: "Birthdays",
      showLabel: false,
      presentation: "sections",
      addLabel: "Add birthday",
      createItem: () => ({ year: "", month: "", day: "" }),
      itemConfig: birthday,
      itemTitle: ({ item, index }) =>
        birthdayDraftLabel(item) || `Birthday ${index + 1}`,
    },
    significantDates: {
      kind: "array",
      group: "significantDates",
      label: "Significant dates",
      showLabel: false,
      presentation: "sections",
      addLabel: "Add significant date",
      createItem: () => ({ label: "", date: "" }),
      itemConfig: significantDate,
      itemTitle: ({ item, index }) => item.label || `Date ${index + 1}`,
    },
  },
});
