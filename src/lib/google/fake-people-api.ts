import type { GooglePerson } from "./google-person";
import type { PeopleTransport } from "./people-client";

/** An in-memory People API for tests and Storybook: pages, sync tokens, retries. */
export function createFakePeopleApi(
  initial: GooglePerson[] = [],
  pageSize = 2,
) {
  let people = [...initial];
  let version = 1;
  const changed = new Map<string, number>();
  initial.forEach((person) => changed.set(person.resourceName, version));
  const requests: string[] = [];
  const failures: {
    status: number;
    body?: string;
    headers?: Record<string, string>;
  }[] = [];
  const expired = new Set<string>();
  const api = {
    requests,
    /** Fail the next request with this status (retries consume these in order). */
    failNext(status: number, body = "", headers: Record<string, string> = {}) {
      failures.push({ status, body, headers });
    },
    expireToken(token: string) {
      expired.add(token);
    },
    upsert(person: GooglePerson) {
      version++;
      people = [
        ...people.filter((p) => p.resourceName !== person.resourceName),
        person,
      ];
      changed.set(person.resourceName, version);
    },
    remove(resourceName: string) {
      api.upsert({ resourceName, metadata: { deleted: true } });
    },
    transport: (async (url) => {
      requests.push(url);
      const failure = failures.shift();
      if (failure)
        return {
          status: failure.status,
          headers: failure.headers ?? {},
          body: failure.body ?? "",
        };
      const query = new URL(url).searchParams;
      const token = query.get("syncToken");
      if (token && expired.has(token))
        return {
          status: 400,
          headers: {},
          body: JSON.stringify({
            error: {
              code: 400,
              status: "FAILED_PRECONDITION",
              message: "Sync token expired.",
            },
          }),
        };
      const since = token ? Number(token.replace("sync-", "")) : 0;
      const pending = people
        .filter((p) => (changed.get(p.resourceName) ?? 0) > since)
        .sort((a, b) => a.resourceName.localeCompare(b.resourceName));
      const start = Number(query.get("pageToken")?.replace("page-", "") ?? 0);
      const page = pending.slice(start, start + pageSize);
      const more = start + pageSize < pending.length;
      return {
        status: 200,
        headers: {},
        body: JSON.stringify({
          connections: page,
          ...(more ? { nextPageToken: "page-" + (start + pageSize) } : {}),
          ...(!more ? { nextSyncToken: "sync-" + version } : {}),
        }),
      };
    }) as PeopleTransport,
  };
  return api;
}
