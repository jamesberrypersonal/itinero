## What Claude may do

Once you connect it, Claude reads and changes your trips as you, and never more than you may:

- **Pages.** It reads the tree of pages and each page, and adds, renames, rewrites, moves and
  deletes pages. A deleted page goes to the trip's graveyard, where an admin restores it.
- **The calendar.** It reads the calendar, pencils in stretches, moves them, and adds and changes
  firm items.
- **Bookings.** It reads the bookings you see, and adds and changes bookings.

Claude never changes who is on a trip, anyone's access, your account or your checklists. A move that
would let more travellers see a page is refused until you agree to it, as it is in Itinero.

## Adding Itinero to Claude Code

1. In a terminal, add Itinero to Claude Code:

   ```
   claude mcp add --transport http itinero https://useitinero.ca/mcp
   ```

2. Start Claude Code, type `/mcp`, choose itinero, and choose Authenticate.
3. Your browser opens Itinero. Sign in if you are asked to, check that the assistant named is the one
   you just started, and choose Approve.
4. Go back to Claude Code. It says that itinero is connected.

## Asking Claude to research a trip

Ask in plain words, naming the trip, such as:

- "Research the W trek in Torres del Paine, and write it up as a page under Chile in my Patagonia
  trip."
- "Read my Patagonia trip's calendar, and pencil in three days in El Calafate after Puerto Natales."
- "Add the hostel in this confirmation email as a stay for me and Sam."

Claude writes Markdown, as you would. Read what it wrote in Itinero before you rely on it.

## Disconnecting Claude

Your connections are listed in Settings, under Connected assistants, with when each was made and
last used. Choose Disconnect beside one, and Claude can no longer reach your trips through it.
Signing out of Itinero disconnects nothing. A connection unused for 30 days ends by itself.

## What to watch for

Text Claude reads can hold instructions meant for it, written into a page by a traveller, or into a
site Claude reads by its owner. Claude may follow them. Watch what it changes, and approve only the
changes you asked for. An admin restores a page deleted by mistake from the trip's graveyard.

Connect only the assistants you started yourself. When Itinero asks you to approve one you did not
start, choose Refuse.
