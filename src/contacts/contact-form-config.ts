import { defineFormConfig } from "@lapismd/design-core/forms/core";
import type {
  ContactAddress,
  ContactFields,
  SignificantDate,
} from "./contact-fields";

import type { Organization, BirthdayDraft } from "./person";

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

export const contactHistoryForm = defineFormConfig<ContactHistory>()({
  id: "contact-history",
  fields: {
    addresses: {
      kind: "array",
      label: "Addresses",
      appearance: "subsection",
      presentation: "sections",
      addButtonPresentation: "panel",
      addLabel: "Add address",
      createItem: () => ({ streetAddress: "" }),
      itemConfig: address,
      itemTitle: ({ item, index }) => item.type || `Address ${index + 1}`,
    },
    organizations: {
      kind: "array",
      label: "Organisations",
      appearance: "subsection",
      presentation: "sections",
      addButtonPresentation: "panel",
      addLabel: "Add organisation",
      createItem: () => ({ name: "" }),
      itemConfig: organization,
      itemTitle: ({ item, index }) => item.name || `Organisation ${index + 1}`,
    },
    birthdays: {
      kind: "array",
      label: "Birthdays",
      appearance: "subsection",
      presentation: "sections",
      addButtonPresentation: "panel",
      addLabel: "Add birthday",
      createItem: () => ({ year: "", month: "", day: "" }),
      itemConfig: birthday,
      itemTitle: ({ index }) => `Birthday ${index + 1}`,
    },
    significantDates: {
      kind: "array",
      label: "Significant dates",
      appearance: "subsection",
      presentation: "sections",
      addButtonPresentation: "panel",
      addLabel: "Add significant date",
      createItem: () => ({ label: "", date: "" }),
      itemConfig: significantDate,
      itemTitle: ({ item, index }) => item.label || `Date ${index + 1}`,
    },
  },
});
