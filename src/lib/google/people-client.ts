import type { GooglePerson } from "./google-person";

/** One authenticated request to the People API; the host attaches the token. */
export type PeopleTransport = (
  url: string,
  init?: {
    method?: "GET" | "PATCH";
    headers?: Record<string, string>;
    body?: string;
  },
) => Promise<{ status: number; headers: Record<string, string>; body: string }>;

export const PEOPLE_ORIGIN = "https://people.googleapis.com";
export const PERSON_FIELDS = [
  "names",
  "organizations",
  "birthdays",
  "photos",
  "emailAddresses",
  "phoneNumbers",
  "urls",
  "userDefined",
  "addresses",
  "memberships",
  "metadata",
] as const;

export class PeopleApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Google's `error.status`, such as `FAILED_PRECONDITION`. */
    readonly code?: string,
  ) {
    super(message);
    this.name = "PeopleApiError";
  }
}

export interface ListOptions {
  /** A token from a previous full import; omit for a full import. */
  syncToken?: string;
  pageSize?: number;
  /** Test seam: waits between retries. */
  sleep?: (ms: number) => Promise<void>;
  /** Retries for 429 and 5xx; default 3. */
  retries?: number;
}

export interface ListResult {
  people: GooglePerson[];
  /** Pass this next time for an incremental import. */
  nextSyncToken?: string;
  /** The stored token expired; this result is a full import instead. */
  fullResync: boolean;
}

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

async function request(
  transport: PeopleTransport,
  url: string,
  options: Pick<ListOptions, "sleep" | "retries">,
  init: { method: "GET" | "PATCH"; body?: string } = { method: "GET" },
) {
  const sleep = options.sleep ?? wait;
  const retries = options.retries ?? 3;
  for (let attempt = 0; ; attempt++) {
    const response = await transport(
      url,
      init.body === undefined
        ? { method: init.method }
        : {
            method: init.method,
            headers: { "content-type": "application/json" },
            body: init.body,
          },
    );
    if (response.status >= 200 && response.status < 300)
      return JSON.parse(response.body || "{}") as Record<string, unknown>;
    const retryable = response.status === 429 || response.status >= 500;
    if (retryable && attempt < retries) {
      const after = Number(response.headers["retry-after"]);
      await sleep(
        Number.isFinite(after) && after > 0
          ? Math.min(after * 1000, 60_000)
          : Math.min(500 * 2 ** attempt, 8_000),
      );
      continue;
    }
    let code: string | undefined;
    let message = "People API request failed (" + response.status + ")";
    try {
      const error = (
        JSON.parse(response.body) as { error?: Record<string, string> }
      ).error;
      code = error?.status;
      if (error?.message) message = error.message;
    } catch {
      // The body is not JSON; keep the generic message.
    }
    throw new PeopleApiError(message, response.status, code);
  }
}

/** Every connection, following pages; an expired sync token falls back to a full import. */
export async function listConnections(
  transport: PeopleTransport,
  options: ListOptions = {},
): Promise<ListResult> {
  const run = async (syncToken: string | undefined) => {
    const people: GooglePerson[] = [];
    let pageToken: string | undefined;
    let nextSyncToken: string | undefined;
    do {
      const query = new URLSearchParams({
        personFields: PERSON_FIELDS.join(","),
        pageSize: String(options.pageSize ?? 200),
        requestSyncToken: "true",
        ...(syncToken ? { syncToken } : {}),
        ...(pageToken ? { pageToken } : {}),
      });
      const page = await request(
        transport,
        PEOPLE_ORIGIN + "/v1/people/me/connections?" + query,
        options,
      );
      people.push(...((page.connections as GooglePerson[] | undefined) ?? []));
      pageToken = (page.nextPageToken as string | undefined) || undefined;
      nextSyncToken =
        (page.nextSyncToken as string | undefined) || nextSyncToken;
    } while (pageToken);
    return { people, nextSyncToken };
  };
  try {
    return {
      ...(await run(options.syncToken)),
      fullResync: !options.syncToken,
    };
  } catch (error) {
    if (
      options.syncToken &&
      error instanceof PeopleApiError &&
      error.status === 400 &&
      error.code === "FAILED_PRECONDITION"
    )
      return { ...(await run(undefined)), fullResync: true };
    throw error;
  }
}

/** Google rejected an edit because the contact changed since it was imported. */
export class StaleContactError extends Error {
  override name = "StaleContactError";
}

/**
 * Update the Google-owned fields in `fields` of one contact. `person.etag`
 * must be the etag last imported; Google refuses the edit if it changed.
 */
export async function updateContact(
  transport: PeopleTransport,
  person: GooglePerson,
  fields: readonly string[],
  options: Pick<ListOptions, "sleep" | "retries"> = {},
): Promise<GooglePerson> {
  const query = new URLSearchParams({
    updatePersonFields: fields.join(","),
    personFields: PERSON_FIELDS.join(","),
  });
  try {
    return (await request(
      transport,
      PEOPLE_ORIGIN + "/v1/" + person.resourceName + ":updateContact?" + query,
      options,
      { method: "PATCH", body: JSON.stringify(person) },
    )) as unknown as GooglePerson;
  } catch (error) {
    if (
      error instanceof PeopleApiError &&
      (error.status === 412 ||
        (error.status === 400 && error.code === "FAILED_PRECONDITION"))
    )
      throw new StaleContactError(error.message);
    throw error;
  }
}

/** Names of the user's own contact groups, by resource name. */
export async function listContactGroups(
  transport: PeopleTransport,
  options: Pick<ListOptions, "sleep" | "retries"> = {},
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  let pageToken: string | undefined;
  do {
    const query = new URLSearchParams({
      groupFields: "name,groupType",
      pageSize: "200",
      ...(pageToken ? { pageToken } : {}),
    });
    const page = await request(
      transport,
      PEOPLE_ORIGIN + "/v1/contactGroups?" + query,
      options,
    );
    for (const group of (page.contactGroups as
      | { resourceName: string; name?: string; groupType?: string }[]
      | undefined) ?? [])
      if (group.groupType === "USER_CONTACT_GROUP" && group.name)
        names.set(group.resourceName, group.name);
    pageToken = (page.nextPageToken as string | undefined) || undefined;
  } while (pageToken);
  return names;
}
