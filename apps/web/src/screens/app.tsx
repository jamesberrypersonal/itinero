// The screens' root: each address's screen (docs/spec/web/screens.md §3.1), the bars of a version
// waiting and a version too old, and the guards of signing in and choosing a name (§4.1).

import { useEffect, useState } from "preact/hooks";
import { UpdateRequired, UpdateWaiting } from "../shell/notices.tsx";
import * as store from "../store/index.ts";
import { ChooseName, Invitation, SignIn } from "./account.tsx";
import { Advice } from "./advice.tsx";
import { forgetNameOwed, nameOwed } from "./auth.ts";
import { forgetOpenBranches } from "./branches.ts";
import { forgetHiddenCalendars, hiddenCalendars } from "./hidden-calendars.ts";
import type { FirmItem } from "@itinero/itinerary";
import { BookingForm, Bookings, BookingView } from "./bookings.tsx";
import { Calendar } from "./calendar.tsx";
import { Claude, Connect } from "./connect.tsx";
import { ChecklistScreen, Checklists, Library, SharedTemplateScreen, TemplateScreen } from "./checklists.tsx";
import { Member, Members } from "./members.tsx";
import { Graveyard, PageEditor, PageTree, PageView, Search } from "./pages.tsx";
import { go, match, useLocation } from "./router.tsx";
import { Settings } from "./settings.tsx";
import { Sheet } from "./sheet.tsx";
import { useHiddenCalendars, useShellState } from "./state.ts";
import { Home, TripFrame } from "./trip.tsx";
import { NewTrip, Trips } from "./trips.tsx";

/** Addresses a traveller who is signed out may open. */
const OPEN = ["/sign-in", "/claude"];

export function App({ initialAccount }: { initialAccount: string | undefined }) {
  const shell = useShellState();
  // Read by the routes, which draw again when a calendar is shown or hidden.
  useHiddenCalendars();
  const { path, search } = useLocation();
  const [account, setAccount] = useState(initialAccount);
  // The address whose account has been read. Signing in, in this window, records the account with
  // the trip store, so it is read again at each address before any guard acts on it.
  const [checked, setChecked] = useState(location.pathname);

  useEffect(
    () =>
      store.onSignedOut(() => {
        forgetNameOwed();
        forgetOpenBranches();
        forgetHiddenCalendars();
        setAccount(undefined);
        // An assistant's request to connect survives a session that ended, so signing in again
        // returns to it (§4.13). The trip store may say so more than once: on the sign-in screen,
        // its address, and where it returns to, stay.
        if (location.pathname === "/sign-in") return;
        go(location.pathname === "/connect" ? `/sign-in?next=${encodeURIComponent(location.pathname + location.search)}` : "/sign-in", true);
      }),
    [],
  );
  useEffect(() => {
    let live = true;
    void store.open().then((opened) => {
      if (!live) return;
      setAccount(opened.account);
      setChecked(path);
    });
    return () => {
      live = false;
    };
  }, [path]);

  const invitation = match("/invitations/:invitation", path);
  let screen;
  if (checked !== path) {
    screen = null;
  } else if (!account && !OPEN.includes(path) && !invitation) {
    queueMicrotask(() => go(`/sign-in?next=${encodeURIComponent(path + location.search + location.hash)}`, true));
    screen = null;
  } else if (account && path !== "/name" && !invitation && nameOwed() !== undefined) {
    queueMicrotask(() => go(`/name?next=${encodeURIComponent(path + location.search)}`, true));
    screen = null;
  } else {
    screen = route(path, search, account);
  }

  return (
    <div class="app">
      <UpdateRequired state={shell} />
      <UpdateWaiting state={shell} />
      {screen}
    </div>
  );
}

function route(path: string, _search: URLSearchParams, account: string | undefined) {
  const invitation = match("/invitations/:invitation", path);
  if (invitation) return <Invitation id={invitation["invitation"]!} account={account} />;
  if (path === "/sign-in") return account ? (queueMicrotask(() => go("/", true)), null) : <SignIn />;
  if (path === "/claude") return <Claude signedIn={account !== undefined} />;
  if (!account) return null;
  if (path === "/connect") return <Connect />;
  if (path === "/name") return <ChooseName given={nameOwed() ?? ""} />;
  if (path === "/" || path === "") return <Trips />;
  if (path === "/trips/new") return <NewTrip />;
  if (path === "/settings") return <Settings account={account} back={{ href: "/", label: "Trips" }} />;
  if (path === "/library") return <Library />;
  if (path === "/advice") return <Advice />;
  const sharedTemplate = match("/library/shared/:owner/:template", path);
  if (sharedTemplate) return <SharedTemplateScreen owner={sharedTemplate["owner"]!} id={sharedTemplate["template"]!} />;
  const template = match("/library/:template", path);
  if (template) return <TemplateScreen id={template["template"]!} />;

  const trip = match("/trips/:trip", path) ?? match("/trips/:trip/:screen", path) ?? match("/trips/:trip/:screen/:item", path) ?? match("/trips/:trip/:screen/:item/:action", path);
  if (trip) {
    const id = trip["trip"]!;
    const screen = trip["screen"];
    const item = trip["item"];
    const action = trip["action"];
    const parent = new URLSearchParams(location.search).get("parent") ?? undefined;
    return (
      <TripFrame id={id}>
        {(copy) => {
          if (screen === "calendar" && copy.calendar && !hiddenCalendars().has(copy.id)) return <Calendar copy={copy} account={account} />;
          // A traveller with no calendar in their copy, or who hid it on this device: its address
          // opens the home page (§4.4, WEB:SCREENS-F28).
          if (!screen || screen === "calendar") return <Home copy={copy} account={account} />;
          if (screen === "settings") return <Settings account={account} back={{ href: `/trips/${encodeURIComponent(id)}`, label: copy.name }} />;
          if (screen === "members") return item ? <Member copy={copy} account={account} id={item} /> : <Members copy={copy} account={account} />;
          if (screen === "search") return <Search copy={copy} />;
          if (screen === "sheet") return <Sheet copy={copy} account={account} />;
          if (screen === "checklists") return item ? <ChecklistScreen copy={copy} id={item} /> : <Checklists copy={copy} />;
          if (screen === "graveyard") return <Graveyard copy={copy} />;
          if (screen === "pages") {
            if (!item) return <PageTree key={copy.id} copy={copy} account={account} />;
            if (item === "new") return parent ? <PageEditor copy={copy} parent={parent} /> : <PageEditor copy={copy} />;
            if (action === "edit") return <PageEditor copy={copy} id={item} />;
            return <PageView copy={copy} account={account} id={item} />;
          }
          if (screen === "bookings") {
            if (!item) return <Bookings copy={copy} account={account} />;
            if (item === "new") {
              // From a firm item on the calendar, named in the address, or one not yet saved,
              // handed over in the history (ADR-0031).
              const named = new URLSearchParams(location.search).get("firm");
              if (named !== null) {
                const held = copy.calendar?.firm.find((f) => f.id === named);
                return <BookingForm key={named} copy={copy} account={account} firm={held ? { item: held, replaces: true } : "gone"} />;
              }
              const handed = (history.state as { firm?: FirmItem } | null)?.firm;
              return handed ? <BookingForm key={handed.id} copy={copy} account={account} firm={{ item: handed, replaces: false }} /> : <BookingForm copy={copy} account={account} />;
            }
            if (action === "edit") return <BookingForm copy={copy} account={account} id={item} />;
            return <BookingView copy={copy} account={account} id={item} />;
          }
          return <Home copy={copy} account={account} />;
        }}
      </TripFrame>
    );
  }
  return <Trips />;
}
