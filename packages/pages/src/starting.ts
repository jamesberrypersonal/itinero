// The built-in texts a new page starts with (spec §4.1, §4.9): one for a country's page, and one for
// every other page. A trip's creator may give texts of their own instead (spec §4.9).

/** How a traveller writes a page, at the top of both texts. */
const GUIDE = String.raw`### Formatting Guide

- *Citation labels: [Reddit], [Insta], [YouTube], [Website] etc.*
  - *Add a year if the info could go stale (e.g. [Reddit, 2018])*
  - *Links can be formatted as \[title](link)*
  - *Mark anything unconfirmed with [unverified]*
- *Prefix follow-ups with TODO:*
- *Headers can be added by starting a line with #*
  - *Subheaders can be added by starting the line with multiple #s - the more you use the smaller the header font (ex. ## is smaller than #, ### is smaller than that, etc.)*

---
`;

const PAGE = `${GUIDE}
## General Info

-

## Things to Do

-

## Places to See

-

## Food to Eat

-

## Nightlife

-

## Getting Around

-

## Notes

-
`;

const COUNTRY = `${GUIDE}
## Travel and Transport

### Border Entry/Exit Details

- *Visa needed? Cost, how to get it*
- *Forms, fees, border opening/closing times, requirements even if no visa (onward travel proof), stay limits, cash needed, etc.*

### Getting Around

*General resources for the whole country (bus guides, shuttle operators). Routes to a specific city go on that city's page.*

## General Info

### Phone plan

*SIM/eSIM plan: which provider, where and how to get it*

### Money

*Currency used, cash to carry (small bills), how to get it, best ATMs, whether our cards work, tipping culture*

### Useful Apps

*Ride-hailing, offline maps, WhatsApp for bookings*

### Safety

*Scams, areas or times to avoid, border scams*

### Health

*Vaccines/meds, water safety, mosquitoes, travel insurance*

## Cultural Info

### Best time/weather

*Rainy vs dry season, holidays and festivals*

### Dishes to try

*National dishes and drinks, street food. City pages can repeat these with where to find them.*

### Popular Activities

*Popular things to do and see in the country. These can be included in more detail on the relevant city page.*

## Notes

-

# Emergency Info

### Embassy

- **Address:**
- **Phone:**
- **email:**
- [passport services]()

### Local Services

* **Emergency Line:**
`;

const TEXT = { page: PAGE, country: COUNTRY } as const;

/** The built-in text a new page starts with: a country's page's, or every other page's. */
export function startingText(kind: "page" | "country"): string {
  return TEXT[kind];
}
