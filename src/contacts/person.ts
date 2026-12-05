/** The editable subset of Google People fields. Imported metadata stays on its entry. */
interface PersonEntry {
  metadata?: { primary?: boolean };
}
export interface PersonName extends PersonEntry {
  unstructuredName?: string;
  displayName?: string;
  givenName?: string;
  middleName?: string;
  familyName?: string;
}
export interface Organization extends PersonEntry {
  name?: string;
  title?: string;
  department?: string;
}
export interface Photo extends PersonEntry {
  url: string;
  default?: boolean;
}
export interface Birthday extends PersonEntry {
  date?: { year?: number; month?: number; day?: number };
  text?: string;
}

export function primary<T extends PersonEntry>(entries: T[]): T | undefined {
  return entries.find((entry) => entry.metadata?.primary) ?? entries[0];
}

export function nameParts(name?: PersonName) {
  return [name?.givenName, name?.middleName, name?.familyName]
    .filter(Boolean)
    .join(" ");
}

export function fullName(name?: PersonName) {
  return name?.displayName || name?.unstructuredName || nameParts(name);
}

export function replacePrimary<T extends PersonEntry>(
  entries: T[],
  next?: T,
): T[] {
  const old = primary(entries);
  if (!old) return next ? [next] : [];
  return entries.flatMap((entry) =>
    entry !== old ? [entry] : next ? [next] : [],
  );
}

export function editedNames(
  names: PersonName[],
  name: string,
  parts: PersonName,
): PersonName[] {
  const old = primary(names);
  const partsChanged = (
    ["givenName", "middleName", "familyName"] as const
  ).some((key) => (parts[key] ?? "") !== (old?.[key] ?? ""));
  if (name === fullName(old) && !partsChanged) return names;
  const next = { ...old, ...parts };
  delete next.displayName;
  delete next.unstructuredName;
  const custom = name.trim();
  if (
    custom &&
    (!partsChanged || custom !== fullName(old)) &&
    custom !== nameParts(next)
  )
    next.unstructuredName = custom;
  for (const key of ["givenName", "middleName", "familyName"] as const) {
    if (!next[key]) delete next[key];
  }
  return replacePrimary(names, next);
}

export function formatBirthday({ date, text }: Birthday) {
  if (!date) return text ?? "";
  const { year, month, day } = date;
  if (!month) return String(year);
  const value = new Date(0);
  value.setUTCFullYear(year || 2000, month - 1, day || 1);
  return new Intl.DateTimeFormat(undefined, {
    timeZone: "UTC",
    month: "long",
    ...(day && { day: "numeric" }),
    ...(year && { year: "numeric" }),
  }).format(value);
}

export function validateBirthday(birthday: Birthday) {
  if (!birthday.date) {
    if (!birthday.text?.trim()) throw Error("Enter a birthday.");
    return;
  }
  const { year = 0, month = 0, day = 0 } = birthday.date;
  const last = new Date(0);
  last.setUTCFullYear(year || 2000, month, 0);
  if ((!year && !(month && day)) || (day && !month) || day > last.getUTCDate())
    throw Error("Choose a valid birthday.");
}

export function displayPhoto(photos: Photo[]) {
  return primary(photos.filter((photo) => !photo.default))?.url ?? "";
}

export function editPhoto(photos: Photo[], url: string) {
  if (url === displayPhoto(photos)) return photos;
  const previous =
    primary(photos.filter((photo) => !photo.default)) ?? primary(photos);
  if (!previous) return url ? [{ url }] : [];
  return photos.flatMap((photo) => {
    if (photo !== previous) return [photo];
    if (!url) return [];
    const next = { ...photo, url };
    delete next.default;
    return [next];
  });
}

/** The draft's birthday as display text, ignoring parts that are out of range. */
export function birthdayDraftLabel({ year, month, day, text }: BirthdayDraft) {
  const part = (value: string, max: number) => {
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 && n <= max ? n : undefined;
  };
  const parts = {
    year: part(year, 9999),
    month: part(month, 12),
    day: part(day, 31),
  };
  if (!parts.month) delete parts.day;
  if (!parts.year && !parts.month) return text?.trim() ?? "";
  return formatBirthday({ date: parts });
}

export type BirthdayDraft = Birthday & {
  year: string;
  month: string;
  day: string;
};
export function birthdayDraft({ date, ...rest }: Birthday): BirthdayDraft {
  return {
    ...rest,
    date,
    year: String(date?.year || ""),
    month: String(date?.month || ""),
    day: String(date?.day || ""),
  };
}
export function savedBirthday({
  year,
  month,
  day,
  text,
  date,
  ...rest
}: BirthdayDraft): Birthday {
  const birthday: Birthday = { ...rest };
  if (text?.trim()) birthday.text = text.trim();
  if (
    date &&
    [year, month, day].every(
      (part, index) =>
        Number(part) === ([date.year, date.month, date.day][index] || 0),
    )
  ) {
    birthday.date = date;
  } else if (year || month || day) {
    birthday.date = {
      ...(year && { year: Number(year) }),
      ...(month && { month: Number(month) }),
      ...(day && { day: Number(day) }),
    };
  }
  validateBirthday(birthday);
  return birthday;
}
