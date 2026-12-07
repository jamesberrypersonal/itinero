// The requests access/connections answers under /api/ (docs/spec/access/connections.md §3.2): the
// web app's screen that asks a traveller to approve a connection, and the list in the settings.

import { approve, ask, disconnect, listConnections, refuseConnection, type BadConnection } from "./connections.ts";
import { body, refused } from "./result.ts";
import type { Route, SignedIn } from "./route.ts";

/** A `bad-connection` refusal keeps its `redirect`, which `refused` would drop (§3.2). */
function badConnection(bad: BadConnection, headers: HeadersInit = {}): Response {
  return Response.json(bad, { status: 400, headers });
}

type Stepped<T> = { ok: true; value: T } | { ok: false; bad: BadConnection };

function stepped<T>(result: Stepped<T>, headers: HeadersInit = {}, status = 200): Response {
  return result.ok ? Response.json(result.value, { status, headers }) : badConnection(result.bad, headers);
}

/**
 * A path segment, decoded. A segment with a broken escape is kept as it stands: no connection's
 * identifier holds a `%`, so `disconnect` refuses it with `not-a-connection` (§4.6).
 */
function decoded(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export const connectionRoutes: Route[] = [
  {
    method: "POST",
    path: /^\/api\/connections\/ask$/,
    signedIn: true,
    answer: async (request, _, by) => {
      const read = await body(request);
      if (!read.ok) return refused(read.refusal, by!.headers);
      return stepped(await ask(read.value.request), by!.headers);
    },
  },
  {
    method: "POST",
    path: /^\/api\/connections$/,
    signedIn: true,
    answer: async (request, _, by) => {
      const read = await body(request);
      if (!read.ok) return refused(read.refusal, by!.headers);
      return stepped(await approve(read.value.request, by!.account), by!.headers, 201);
    },
  },
  {
    method: "POST",
    path: /^\/api\/connections\/refuse$/,
    signedIn: false,
    answer: async (request) => {
      const read = await body(request);
      if (!read.ok) return refused(read.refusal);
      return stepped(await refuseConnection(read.value.request));
    },
  },
  {
    method: "GET",
    path: /^\/api\/connections$/,
    signedIn: true,
    answer: async (_, __, by) => Response.json(await listConnections(by!.account), { headers: by!.headers }),
  },
  {
    method: "DELETE",
    path: /^\/api\/connections\/([^/]+)$/,
    signedIn: true,
    answer: async (_, match, by: SignedIn | undefined) => {
      const result = await disconnect(by!.account, decoded(match[1]!));
      if (!result.ok) return refused(result.refusal, by!.headers);
      return new Response(null, { status: 204, headers: by!.headers });
    },
  },
];
