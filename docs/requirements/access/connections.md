# The connections component

What the component `access/connections` promises to the components that use it, and through them to
travellers. The connections component lets a traveller connect an assistant to their account, says
which account each of the assistant's requests is made by, and lets the traveller see and end each
connection. The component registry, `components.md`, gives it the prefix `ACC:CONNECTIONS`.

Two roles appear below. A caller is a component that uses the connections component, such as the
web app, which travellers use on a computer or a phone. The traveller is the role
`requirements/README.md` defines.

An assistant is a program that acts for a traveller outside Itinero's own app, such as Claude Code.
A connection is one assistant's access to one traveller's account, from the moment the traveller
approves it until it ends (ADR-0032, Claude reaches a trip through Itinero's own MCP server, signed
in with OAuth). A token is the proof an assistant holds of its connection, which it sends with every
request.

---

## Functional requirements

### ACC:CONNECTIONS-F1 — An assistant connects only once its traveller approves it, signed in

The connections component makes a connection only when a signed-in traveller approves the
assistant's request to connect. Before the traveller approves, the component gives the caller the
assistant's name, and the address its access will be sent to. A request from an assistant Itinero
does not know, or to an address the assistant did not give when it first asked, is refused, saying
why. A traveller who refuses sends the assistant away with no connection. ^acc-connections-f1

- **Verification:** against the connections component, with a stand-in assistant that registers and
  connects as Claude Code does,
    - as a traveller signed in, ask to approve its request, and confirm the assistant's name and
      address are given
    - ask or approve with no session, and confirm each is refused, and no connection is made
    - approve, and confirm the assistant is given a token, once it proves it made the request
    - refuse, and confirm the assistant is told so, and the traveller has no connection
    - ask for an assistant Itinero does not know, and for an address the assistant did not give,
      and confirm each is refused, with the reason

> **What does this buy?** A traveller lets Claude into their trips without handing it their own
> sign-in, and nothing gets in without their say (`ACC-F15`).

> **Why show the address?** An assistant names itself. The address its access goes to is what
> tells a traveller where the access will be held, such as a program on their own computer.

### ACC:CONNECTIONS-F2 — Each request with a connection's token is made by its traveller's account

For each request a caller passes it that carries a connection's token, the connections component
gives the account whose traveller approved the connection, or refuses it, saying why. A request with
no token, a made-up one, or a token of a connection that has ended, is refused. ^acc-connections-f2

- **Verification:** against the connections component, with two travellers, each with a connection,
    - pass a request with each connection's token, and confirm each gives its own traveller's
      account
    - pass a request with no token, and one with a made-up token, and confirm each is refused
    - renew a token as an assistant does, and confirm the new one gives the same account

> **What does this buy?** An assistant acts as its traveller and as no one else, so every check of
> what a traveller may do on a trip holds for their assistant too (`ACC-NFR1`).

> **Does a connection need the web app's version?** No. A connection is not the web app, and its
> requests are not refused for the version of the web app (`WEB:SHELL-F5`).

### ACC:CONNECTIONS-F3 — A traveller sees each of their connections, with when it was made and last used

The connections component gives a caller a traveller's connections, each with its assistant's name,
when it was made, and when it was last used, to within an hour, or that it has not been used. A
traveller is given only their own connections. ^acc-connections-f3

- **Verification:** against the connections component,
    - connect two assistants, and confirm both are given, each with its name and when it was made,
      and as not yet used
    - use one, and confirm its last use is given
    - ask as another traveller, and confirm neither is given

> **What does this buy?** A traveller sees what has access to their trips, and spots one they no
> longer use or never approved (`ACC-F15`).

### ACC:CONNECTIONS-F4 — A traveller ends any of their connections, and it is refused from then on

A traveller ends any one of their connections. Every request with its tokens is refused from then
on, and the traveller's other connections are unchanged. Signing out of the web app ends no
connection. Approving an assistant that is already connected replaces its connection with the new
one. ^acc-connections-f4

- **Verification:** against the connections component,
    - connect two assistants, end one, and confirm its tokens are refused, and the other's still work
    - end another traveller's connection, and confirm it is refused, and the connection unchanged
    - sign out, and confirm the connection still works
    - approve the same assistant twice, and confirm the traveller has one connection, whose first
      token is refused

> **What does this buy?** A traveller who stops using an assistant, or loses the computer it runs
> on, cuts it off at once (`ACC-F15`).

### ACC:CONNECTIONS-F5 — A connection unused for 30 days ends by itself

A connection whose assistant has not used it, or renewed its token, for 30 days ends, and its tokens
are refused. A connection used within every 30 days keeps working. ^acc-connections-f5

- **Verification:** against the connections component, with the clock moved on,
    - renew a token after 29 days, and again after a further 29, and confirm both work
    - leave a connection for 30 days, and confirm its token is refused, and the traveller no longer
      sees it

> **What does this buy?** An assistant a traveller has forgotten about stops having access to their
> trips without their doing anything.

---

## Non-functional requirements

### ACC:CONNECTIONS-NFR1 — Nothing Itinero stores lets a stolen copy act as a connection

The connections component stores no connection's token as it was given. A copy of everything it
stores lets no one make a request as any connection. ^acc-connections-nfr1

- **Verification:**
    - read everything the connections component stores, and confirm no token it gave appears in it

> **What does this buy?** A leak of Itinero's stored data lets no one into a traveller's trips
> through their assistant.

---

## Non-requirements

| Identifier | The connections component does not | Because |
|---|---|---|
| **ACC:CONNECTIONS-NR1** | Give a connection less than its traveller may do, such as reading but not changing | A connection acts as its traveller, and no more (ADR-0032) |
| **ACC:CONNECTIONS-NR2** | Give an assistant a token without its traveller approving it, such as one a traveller copies from the app | A copied token is a secret a traveller has to handle, and grants their whole account (ADR-0032) |
| **ACC:CONNECTIONS-NR3** | Decide what a connection may do on a trip | `access/permissions` decides, once the connections component has named the traveller |
| **ACC:CONNECTIONS-NR4** | Promise that Claude on the web or on the phone connects | The first connections are for Claude Code, and the others have not been tried. They are future work |

^acc-connections-nr
