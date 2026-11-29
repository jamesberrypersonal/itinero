// Travel advice, the same on every trip: Markdown kept in the repository and built into each
// version, so it reads with no connection (docs/spec/web/screens.md §4.12, WEB:SCREENS-F25).

import { useLayoutEffect, useMemo, useRef } from "preact/hooks";
import text from "./advice.md?raw";
import { toHtml } from "./markdown.ts";
import { Title } from "./ui.tsx";

/** The travel advice screen (§4.12). */
export function Advice() {
  const host = useRef<HTMLDivElement>(null);
  const html = useMemo(() => toHtml(text), []);
  useLayoutEffect(() => {
    // Every link leaves Itinero: it opens in a new tab, with no referrer, as a page's do (§4.6).
    for (const link of Array.from(host.current?.querySelectorAll("a") ?? [])) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.referrerPolicy = "no-referrer";
    }
  }, [html]);
  return (
    <main class="screen" data-screen="advice">
      <Title back={{ href: "/", label: "Trips" }}>Travel advice</Title>
      <div class="prose" ref={host} dangerouslySetInnerHTML={{ __html: html }} />
    </main>
  );
}
