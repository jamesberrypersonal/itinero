// Connecting an assistant, such as Claude Code: the screen at /connect where a traveller approves or
// refuses one, and the page of instructions for using Itinero with Claude, at /claude
// (docs/spec/web/screens.md §4.13, §4.14).

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { approveConnection, askConnection, refuseConnection, type Asking } from "./auth.ts";
import text from "./using-claude.md?raw";
import { toHtml } from "./markdown.ts";
import { Link } from "./router.tsx";
import { Button, Group, Refused, Row, Title } from "./ui.tsx";

type Stage =
  | { stage: "asking" }
  | { stage: "asked"; asking: Asking }
  | { stage: "refused"; message: string; redirect?: string | undefined }
  | { stage: "leaving"; to: "approved" | "refused" };

/** The screen at /connect, opened by an assistant with its request to connect as the query (§4.13). */
export function Connect() {
  // The query is read once: the assistant's request, as it opened the screen.
  const query = useMemo(() => location.search, []);
  const [stage, setStage] = useState<Stage>({ stage: "asking" });
  const [error, setError] = useState<string>();
  // Set while Approve or Refuse is being sent, so a second press sends nothing: the ref at once, and
  // the state to disable both buttons once the screen is drawn again.
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void askConnection(query).then((asked) => {
      if (asked.ok) setStage({ stage: "asked", asking: asked.value });
      else setStage({ stage: "refused", message: asked.refusal.message, redirect: asked.refusal.details?.["redirect"] });
    });
  }, [query]);

  const leave = async (decision: "approved" | "refused") => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(undefined);
    const sent = decision === "approved" ? await approveConnection(query) : await refuseConnection(query);
    if (!sent.ok) {
      sending.current = false;
      setBusy(false);
      // A request refused with an address to tell the assistant is answered as when it was first read.
      const redirect = sent.refusal.details?.["redirect"];
      if (redirect) return setStage({ stage: "refused", message: sent.refusal.message, redirect });
      return setError(sent.refusal.message);
    }
    setStage({ stage: "leaving", to: decision });
    location.assign(sent.value.redirect);
  };

  return (
    <main class="screen narrow" data-screen="connect">
      <Title back={{ href: "/", label: "Trips" }}>Connect an assistant</Title>
      {stage.stage === "asking" ? <p class="footnote">Reading the request…</p> : null}
      {stage.stage === "refused" ? (
        <>
          <Refused message={stage.message} />
          {stage.redirect ? (
            <Button kind="plain" data-action="back-to-assistant" onClick={() => location.assign(stage.redirect!)}>
              Go back to the assistant
            </Button>
          ) : null}
        </>
      ) : null}
      {stage.stage === "asked" ? (
        <>
          <Group heading="Asking to connect">
            <Row>
              <span data-connect="client">{stage.asking.client}</span>
            </Row>
          </Group>
          <div class="prose" data-connect="what">
            <p>
              {stage.asking.client} asks to read and change your trips as you: their pages, their calendars and the bookings you see, and no more than you may. It
              cannot change who is on a trip, anyone's access, your account or your checklists.
            </p>
            <p data-connect="host">
              Its access will be sent to <strong>{stage.asking.host}</strong>.
            </p>
            {stage.asking.local ? (
              <p data-connect="local">This is a program on this computer. Approve only if you just started connecting from it, such as in Claude Code.</p>
            ) : null}
            <p>
              <Link href="/claude">Using Itinero with Claude</Link>
            </p>
          </div>
          <div class="dialog-actions">
            <Button kind="plain" data-action="refuse" disabled={busy} onClick={() => void leave("refused")}>
              Refuse
            </Button>
            <Button data-action="approve" disabled={busy} onClick={() => void leave("approved")}>
              Approve
            </Button>
          </div>
          <Refused message={error} />
        </>
      ) : null}
      {stage.stage === "leaving" ? (
        <p class="footnote" role="status" data-connect="leaving">
          {stage.to === "approved" ? "Approved. Go back to the assistant." : "Refused. Go back to the assistant."}
        </p>
      ) : null}
    </main>
  );
}

/** The page of instructions for using Itinero with Claude, readable without signing in (§4.14). */
export function Claude({ signedIn }: { signedIn: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const html = useMemo(() => toHtml(text), []);
  useLayoutEffect(() => {
    // Every link leaves Itinero: it opens in a new tab, with no referrer, as the travel advice's do.
    for (const link of Array.from(host.current?.querySelectorAll("a") ?? [])) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.referrerPolicy = "no-referrer";
    }
  }, [html]);
  return (
    <main class="screen" data-screen="claude">
      <Title back={signedIn ? { href: "/", label: "Trips" } : { href: "/sign-in", label: "Sign in" }}>Using Itinero with Claude</Title>
      <div class="prose" ref={host} dangerouslySetInnerHTML={{ __html: html }} />
    </main>
  );
}
