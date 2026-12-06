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
    /** Contact groups the fake account has; set before importing. */
    groups: [] as {
      resourceName: string;
      name?: string;
      groupType?: string;
    }[],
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
    transport: (async (url, init) => {
      requests.push(url);
      const failure = failures.shift();
      if (failure)
        return {
          status: failure.status,
          headers: failure.headers ?? {},
          body: failure.body ?? "",
        };
      const query = new URL(url).searchParams;
      if (new URL(url).pathname === "/v1/contactGroups")
        return {
          status: 200,
          headers: {},
          body: JSON.stringify({ contactGroups: api.groups }),
        };
      if (init?.method === "PATCH") {
        const edit = JSON.parse(init.body ?? "{}") as GooglePerson;
        const name = decodeURIComponent(
          new URL(url).pathname.slice(4).replace(":updateContact", ""),
        );
        const current = people.find((p) => p.resourceName === name);
        if (!current || current.etag !== edit.etag)
          return {
            status: 400,
            headers: {},
            body: JSON.stringify({
              error: {
                code: 400,
                status: "FAILED_PRECONDITION",
                message:
                  "Request person.etag is different than the current etag.",
              },
            }),
          };
        const updated: GooglePerson = { ...current };
        for (const key of (query.get("updatePersonFields") ?? "").split(",")) {
          const row = (edit as unknown as Record<string, unknown>)[key];
          if (row === undefined)
            delete (updated as unknown as Record<string, unknown>)[key];
          else (updated as unknown as Record<string, unknown>)[key] = row;
        }
        updated.etag = "e" + ++version + "-" + name.replace(/\D/g, "");
        api.upsert(updated);
        return { status: 200, headers: {}, body: JSON.stringify(updated) };
      }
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
