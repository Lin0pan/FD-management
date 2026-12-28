# UI styling guide

The rules for every screen in `src/app/`. Read this before building or changing one. It is the whole
standard — there is no second UI document.

## 1. The stack

Tailwind **v4, no config file** — the theme is the `@theme inline` block in `src/app/globals.css`.
shadcn style `radix-nova`, base colour **zinc**, primitives **Radix** (`radix-ui`), icons
**lucide-react** (§12 — the library is an ADR to change, not a preference), `cn` (= `twMerge(clsx(…))`) in `src/lib/utils.ts`, font **Inter** self-hosted via
`next/font`.

- Installed primitives: `alert badge button card checkbox dialog dropdown-menu input label
radio-group select table textarea`. Anything else: `npx shadcn@latest add <name>`.
- `src/components/ui/` is ordinary project source and ours to edit. **Never re-run `shadcn add` over
  a component we have touched** — it overwrites the edit.
- **The look is the Kontrast-Theme**, which DF chose over the shadcn defaults in October 2026: their
  staff read the screens standing at the counter, some of them older, under whatever light the hall
  has. Everything in this section and in §8's type scale is that theme. Change it as a whole, by
  asking DF again — not one control at a time.
- **Colour is tokens in `globals.css`.** A re-theme changes the token block and the primitives in
  `src/components/ui/`, never a screen. Beyond shadcn's set, five tokens of our own, drawn from
  Tailwind's palette with `--theme()` so a token and the class it replaced are the same pixel:

  | Token                | Is                                    | Used for                                      |
  | -------------------- | ------------------------------------- | --------------------------------------------- |
  | `--rule-strong`      | zinc-400                              | the rule under a table head, `Badge` outline  |
  | `--rule-subtle`      | zinc-200                              | the rule between rows, the edge of a `Stat`   |
  | `--foreground-soft`  | zinc-700                              | table heads, the nav's inactive tabs          |
  | `--destructive-edge` | red-300                               | the outline of a destructive control or panel |
  | `--destructive-wash` | red-50                                | its hover                                     |
  | `shadow-card`        | `0 1px 2px` at 6 % — a `@theme` value | every `Card`, and the counter's mask          |

  `--destructive` is the only chromatic _signal_ token; the meanings live in `accents.ts` (§5).

- **The page is grey and the sections are white.** `--background` is zinc-100, and every `Card` is
  white with a `--border` edge and `shadow-card`, so a section stands off the page in bright light.
  Anything that sits _on the page_ rather than in a card needs a surface of its own — a `bg-muted`
  tile on the page is invisible (`ListLink`, §4, was).
- **Sized for reading standing up**, not `radix-nova`'s office density: `Button`, `Input` and the
  native select are `h-10` (`size="sm"` is `h-9`) with a 10px radius; the counter's lookup
  row is `h-14`. There is no `lg` size: it became the default.
- **Field edges are `--input` `#94949c`, exactly 3:1 on white** — the floor WCAG 1.4.11 sets for a
  control. An empty „TT.MM.JJJJ" field must be findable, which at the old 1.3:1 it was not.
- **Focus is one mark for every control**: a 2px `--ring` outline at 2px offset, set once on
  `:focus-visible` in `globals.css`. The counter is worked by keyboard. Never `outline-none` without
  a replacement, and never a `ring-*` focus style beside it — `tests/e2e/legibility.spec.ts` tabs
  through the register and the counter and fails on any stop without the mark.
- `.dark` tokens exist and nothing toggles them. Do not build a theme switcher without being asked.
- **Do not add**: a form library (`react-hook-form` fights `useActionState`), a toast library (an
  answer renders beside its own button, §7), a date picker, or a chart library. A day is a **typed**
  `TT.MM.JJJJ` text field — `DateInput` in §11, not `<input type="date">` and not a calendar
  ([ADR-013](../architecture/adr/013-type-calendar-days-as-tt-mm-jjjj-instead-of-using-the-native-date-input.md)).

## 2. Page skeleton

```tsx
<main className={SHELL}>
  <div className="flex flex-wrap items-center justify-between gap-3">
    <h1 className={H1}>{de.….heading}</h1>
  </div>
  <Card>…</Card>
</main>
```

- `SHELL` and `H1` from `src/app/shell.ts`. Do not write a width or a heading size per screen: `Nav`
  uses the same `max-w-6xl` container, and a screen that picks another width stops lining up with
  the bar above it.
- The heading row stays **outside** any card. One `Card` per section, `gap-6` between.
- `CardHeader` takes `CardTitle` (+ `CardDescription` where a hint paragraph would have gone);
  section-level controls go in `CardAction`. Rule off a header with
  `<CardHeader className="border-b">` — `Card` adds the matching padding.
- **`<CardTitle><h2>…</h2></CardTitle>`.** `CardTitle` is a `div`; without the `h2` the screen loses
  its heading outline and nothing fails (§9).
- Reach for `CardTitle` when the block is a _part_ of the page; leave it off when the block is what
  the page is _about_. A boundary is not a section.
- **Two save buttons on one screen need a chapter mark, and a bare rule is not one.** A page
  carrying a second `<form>` that saves independently — `/einstellungen` and its Nachweis-Arten list
  — must break the `gap-6` card rhythm where the first form ends, or the second card reads as one
  more section the first button saves. A hairline on its own cannot do it between ringed cards:
  centred in the whitespace it belongs to neither neighbour, and tightened against the card below it
  doubles that card's own top edge. **The rule needs the heading under it**, and the card then drops
  its `CardTitle`:

  ```tsx
  <section aria-labelledby="…-heading" className="mt-8 flex flex-col gap-4 border-t pt-8">
    <h2 id="…-heading" className="text-2xl font-bold">{…}</h2>
    <Card>…</Card>
  </section>
  ```

  That is the same section register as `/kunden/[id]/karte`, and it makes the block a named region
  rather than a card in a stack. Naming the buttons apart („Speichern" / „Arten speichern", §6) is
  the other half and not a substitute. Never make the second save quieter than the first — an
  unsaved list is the failure this is guarding against.

- **No back-link to a section** — the nav reaches every one from everywhere. A back-link that names
  a _record_ stays, in the header row, never stranded under the last card. The one section that has
  them is Übersichten: its lists are reached mostly by shortcuts from other screens, so each names
  its tab beside its heading (`ArrowLeft`, US-38.3) and the tab that is marked and the way out agree.
- The nav holds its section links and nothing else. Anything else global goes beside `<Nav />` in
  `layout.tsx`.

## 3. Layout and density

- **Field grid is twelve columns, and spend them.** 2 for a postcode or house number, 4 for a name,
  6 for a street, 12 for a note. A form where every field is the same width makes the same promise
  about all of them.

  ```tsx
  const GRID = "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12"; // on the wrapper
  const FIELD_ROWS = "grid grid-rows-subgrid row-span-2 gap-1.5"; // on each field
  ```

  `grid-rows-subgrid` is what keeps the controls on one baseline when a German label wraps. Never a
  `min-h-` guess and never `mt-auto`. The field then has exactly two children — a hint under the
  control wraps both in one element.

- A card takes the shell's full width; the field grid inside it does not.
- **One control height per row.** Three heights in a filter row reads as a ragged baseline and is the
  first thing that makes a form look unfinished.
- `max-w-prose` on every sentence. `whitespace-pre-line` wherever a hand-typed reason or note is
  shown verbatim.
- **`Table` for genuinely tabular data** — and for repeated field rows, where the row's identity
  becomes a narrow first column instead of being jammed into every label. For a handful of key/value
  pairs use a two-column table with no header row, and lift the figures that drive the decision out
  as `Stat` tiles (§4).
- `<TableRow className="hover:bg-transparent">` on the row inside `TableHeader`, or the column
  headings light up like a record.
- A column heading is a width: `whitespace-nowrap` gives every column a floor equal to its German
  label. Cut the heading to a shorter _true_ phrase rather than an abbreviation nobody says aloud.
- **Sticky table header needs all four**, or none of them is worth doing:

  ```tsx
  <Card className="overflow-visible">                                  {/* Card ships overflow-hidden */}
    <Table containerClassName="overflow-x-auto xl:overflow-x-visible"> {/* not overflow-y-visible */}
      <TableHeader className="z-10 bg-card xl:sticky xl:top-[52px]">  {/* same xl: as the overflow */}
  ```

  Pick the breakpoint by measuring `documentElement.scrollWidth - clientWidth` at it, not by eye.

- **A sticky offset is measured from the scrollport, so `top-N` and the scrollport have to agree.**
  Sticky shifts a box in _either_ direction: `top: 52px` against a scrollport already at 0 is not
  satisfied by staying put, so the header is pushed 52px **down** — opaque, over the first row.

  | The scrollport is…                                               | The header must be…                        |
  | ---------------------------------------------------------------- | ------------------------------------------ |
  | the **window** (container `overflow-x-visible`)                  | `sticky top-[52px]` — clear the nav        |
  | the **container** (`overflow-x-auto`, `max-h-… overflow-y-auto`) | `sticky top-0` — there is nothing to clear |

  A container whose overflow switches at a breakpoint switches which of those two rows applies, so
  the stickiness carries the **same breakpoint** as the overflow, and the offset is the nav's height,
  which the customer-list spec reads off the bar rather than restating. `/kunden` shipped `sticky top-12`
  against an `xl:`-switched container and hid the first row of the register at every window under
  1280px, for weeks: the row was in the DOM, the result count counted it and the group balance
  counted it, so DF reported a customer missing from the list and every spec stayed green.

- **Anything painted over rows is a `bg-*` and a `z-` away from hiding one.** Whenever you add a
  sticky, fixed or floating element, hit-test what is beneath it at its resting position —
  `document.elementFromPoint` at the centre of the first row, at both sides of every breakpoint
  involved. `toBeVisible()` cannot see this and neither can a screenshot you did not think to take at
  that width; `tests/e2e/layout.ts` is the assertion, and it belongs in the spec of any screen that
  grows one of these.

- **Free text inside a table column gets a ceiling as well as a floor.** `TableCell` ships
  `whitespace-nowrap`, so a long value in a column with only a `min-w-` cannot wrap and cannot be
  cut — it widens the column, and with it the table. Below `xl` the container absorbs that by
  scrolling sideways and the last column leaves the screen; at `xl` and above the container does not
  scroll and the table grows out of its card. DF hit both on their first day of testing, with an
  ordinary double-barrelled name.

  The ceiling goes on an **inner block**, not on the cell: in an auto-layout table it is the inner
  box's `max-width` that clamps the column's min-content contribution.

  ```tsx
  <TableCell className="min-w-44">
    {" "}
    {/* the floor, unchanged */}
    <Link className="block max-w-44 truncate" title={name}>
      {name}
    </Link>
  </TableCell>
  ```

  Floor and ceiling the same number makes the column a fixed width, which is the point: what a
  household is called may not move the table. Pick the number by measuring at 1100px
  (`BELOW_BREAKPOINT`): the register's nine columns at the theme's cell size leave its name column
  176px. The full text stays in the DOM, so search, screen
  readers and the e2e suite still see it, and the `title` spells it out for anyone who cannot tell
  two rows apart from the part they can see. `tests/e2e/layout.ts` has the two assertions —
  `expectNoHorizontalOverflow` and `expectTruncated`, which are needed together: a ceiling set wide
  enough to cut nothing satisfies the first for ever.

- **Outside a column, a name wraps — `break-words`, never `truncate`.** There is room on a heading
  and in a flex row, and the only input that escapes one is a word with nowhere to break. The
  household's printed card (`/kunden/[id]/karte`) is the hard case of the same rule: it is the
  document they are handed, so it wraps and is never cut.
- **A filter label in a grid of several columns is a column too.** The campaign reminder's filter on
  `/kunden` is labelled with DF's name for it, up to 40 characters, and a wrapped label drops its
  control below the rest of the row. Beside other fields it is cut (`sm:truncate`, the whole name
  in `title`); on a phone's single column it wraps. It stays whole in its accessible name and in
  „Gefiltert: …" (US-49).
- **Empty state is an `<Alert role="status">`** inside the card the list would have filled, naming
  the filters in force. "Not configured yet" is a gentler state of its own that points at
  `/einstellungen`; it is not an error screen.
- Bound a long list with `max-h-` + `overflow-y-auto` rather than letting the page grow.

## 4. Emphasis

- **The biggest type belongs to the value that leaves the screen.** Ask of every value: is it read
  aloud, typed into something else, or checked against a piece of paper? Those get the size, the
  `tabular-nums` and the short line — not whatever a database would call the record's title.
- **`Stat` (`src/app/stat.tsx`) is the promotion.** A tile is a figure that drives a decision;
  everything else is a line. Never hand-roll its chrome for something that is not one — two
  components that look identical and read differently teach a rule and then break it.
- **A `Stat` is inert.** A count that opens a list is `ListLink` (`src/app/uebersichten/list-link.tsx`)
  — the Übersichten entries and the „Zu erledigen" rows on Start — never a `Stat` wrapped in a link,
  with the chevron that says it opens (§12). It sits on the page, not in a card, so it wears the
  card's surface — white, `--border`, a faint shadow. That edge is a surface's, like a `Card`'s, not
  §6's write border: a grey fill on the grey page is invisible, and these were until they had one.
- **A row that saves a file is not a `ListLink`** — „Kundenliste als Excel-Datei herunterladen" on
  Übersichten (US-52). It wears the same surface (`LIST_ROW`), but opens nothing: no chevron, and
  the `Download` glyph where the count would be, since „238 Kundenliste" reads as 238 lists.
- Put a promoted pair in the grid that is already there rather than in a parallel `flex` row, so one
  column rhythm runs down the page.
- Where two values exist **to be compared**, they need a shared baseline, the same offset inside
  their tile, `tabular-nums`, and `whitespace-nowrap` plus a `min-w-` floor so neither wraps and both
  tiles stay the same width. Both, not either.
- `tabular-nums` on every number that is read, compared or called out.
- **Stacked pairs take no colon; inline pairs do.** A line break is a separator, a space is not.
- Sizing may differ by task from screen to screen. The _shape_ may not: label above value,
  `tabular-nums`, one spelling of the label everywhere.
- A filled tile is a claim about its container. If it looks orphaned, supply the container; do not
  strip the fill.
- When you find the third hand-rolled copy of a label/value shape, that is the component.

## 5. Colour

- **Theme tokens by default.** `text-muted-foreground`, `text-foreground-soft`, `border-border`,
  `border-rule-subtle`, `bg-muted`, `bg-primary`, `border-destructive-edge` (§1). Never
  `text-foreground/70`, `border-foreground/20`, `bg-foreground/5`, and never a palette grey in a
  screen: a missing step is a token.
- **`src/app/accents.ts` is the list of permitted literal colours**, each reserved for one meaning:

  | Export                        | Meaning                                                                |
  | ----------------------------- | ---------------------------------------------------------------------- |
  | `GROUP_STYLES`                | the RED / BLUE printed card                                            |
  | `FREE_SLOT_ACCENT`            | a customer number is free, somebody waits                              |
  | `CONFIRMATION_ACCENT`         | a write went through                                                   |
  | `REFUSAL_ACCENT`              | a write was refused, nothing is broken; a backup is due (US-48.8)      |
  | `ERROR_ACCENT`                | a write failed and something is wrong                                  |
  | `CAMPAIGN_OUTSTANDING_ACCENT` | a household not yet ticked off the campaign reminder — never a verdict |
  | `NOTE_ATTENTION_ACCENT`       | a note to heed at the hand-out (US-51) — never a verdict               |
  | `NOTE_ATTENTION_EDGE`         | the same, as the edge of the record's „Bemerkung" card (US-54)         |
  | `PAYMENT_STANDING_STYLES`     | a hand-out was paid short, exactly or over                             |
  | `BALANCE_STYLES`              | a household owes, has paid ahead, or neither                           |

  **Before painting a state, look for it there.** If it is not listed, the question is what the state
  means, not which green — and the answer is a new named export in that file, never a tint in a
  screen.

- **Two literals are deliberately outside it**, because each is one screen's own and answers to that
  screen's job: the counter's traffic light (`ausgabe/counter-lookup.tsx`) and the full-strength
  green button beside it (`serve-form.tsx`).
- **A meaning gets one colour application-wide**, and two unrelated meanings must not share a tint on
  one screen. `BALANCE_STYLES` and `PAYMENT_STANDING_STYLES` share the red-50 and blue-50 fills on
  purpose and are the worked example of the rule rather than a breach of it: a hand-out paid short
  and a household carrying a debt are one meaning — money is owed — read at two altitudes. Both stay
  off `GROUP_STYLES`' -100 fills, which are the printed cards. `BALANCE_STYLES` is a **fill without a
  border**, because every `Stat` tile wears the same neutral `--rule-subtle` edge and recolouring one
  of five on a row would make it a different kind of object; a settled balance is `null` and keeps
  `bg-muted`, since colour there means _something is standing_. A second _weight_ of a meaning is
  still that meaning and belongs in `accents.ts` beside the first, not in a screen. Two are currently
  hand-written and must not be copied further: the solid group fill (`bg-red-600` / `bg-blue-700`,
  against `GROUP_STYLES`' tint) exists in `kunden/[id]/karte/page.tsx`, and "the certificate has
  lapsed" is written as amber in `kunden/customer-cells.tsx`, `warteliste/page.tsx`,
  `warteliste/free-slot-banner.tsx` and `warteliste/[entryId]/registrieren/promotion-screen.tsx`.
  `grep -rn "bg-red-\|bg-blue-\|bg-green-\|bg-amber-\|bg-emerald-" src/app` finds every copy.
- **Chrome marks the exception; the default state gets the word and nothing else.** Before adding a
  badge, count how many rows will wear it — if it is most of them, it is not a badge, it is texture.
  Keep which states are exceptions in a `Record<State, Chrome | null>` beside the component, the way
  `STATUS_CHROME` in `kunden/state-word.tsx` does.
  **One column is deliberately excepted**, and it is the only one: the payment standing in the
  record's hand-out history (US-29.8) marks every row, „genau“ included, although most payments are
  exact. The column is a column of _judgments_ rather than of states, and a row carrying an amount
  with no mark beside it reads as one nobody has judged yet — which is exactly the question the
  column exists to answer. Do not take it as licence for a second such column.
- **The word never goes without the chrome** (US-03.4). Wrap the `Badge` _around_ the span holding
  exactly the word; do not let the badge replace it. A glyph is bound by the same rule, and by
  the same registry discipline — §12.
- **Every accent is opaque**: a -100 fill (-50 for the marks on a row), a -400/-500 border and
  -800/-900 text, so the word inside reads at 7:1 or better on the grey page and on a white card
  alike. The translucent `/10` tints of the old look composited with whatever was under them; on a
  grey page that is a different colour from the one on a card.
- Never nest a translucent tint inside a tinted container — the two composite into a third colour
  that means neither. Let the inner element keep the opaque fill and carry its colour in the border.
- To give one `Card` a coloured edge: `<Card className="border-…">`. `Card` already brings a
  `border`, so only its colour changes. **One card is excepted**: `NOTE_ATTENTION_EDGE` adds a 1px
  ring, because a single pixel around a white card of that size was too faint to lead the eye (US-54).
- `Badge` `variant="outline"` when layering an accent on it; `default` paints the text white.
- **A filter that is set wears the `--primary` edge** — `border-primary` plus an inset 1px ring, and
  its choice in semibold — on `/kunden`'s count dropdowns (US-46.4). A theme token rather than an
  accent: a filter is neither good news nor a fault (`customerList.filterSummary` is muted for the
  same reason), and every literal in `accents.ts` already means one of those.

## 6. Controls

> **A border means the control does something to the data. Borderless means it only takes you
> somewhere.**

| Variant       | Spent on                                                                          |
| ------------- | --------------------------------------------------------------------------------- |
| `default`     | the primary write on the screen                                                   |
| `outline`     | a secondary write, a cancel, a `<summary>` that opens a write                     |
| `secondary`   | a write of equal weight beside another                                            |
| `ghost`       | a link that only navigates — `<Button variant="ghost" asChild><Link>`, underlined |
| `destructive` | a confirm step — white, red text, a `--destructive-edge` outline                  |
| `link`        | inline within prose                                                               |

- **A link that opens the screen's write is bordered**, because it _is_ the write, one click earlier:
  „Neuen Kunden aufnehmen" and „Jetzt registrieren" are `default`, „Auf die Warteliste setzen" is
  `outline`. `ghost` is for a link that goes somewhere and does nothing — the hub links, „Filter
  zurücksetzen", „Zur Kundenübersicht".
- The one true exception: a link that is the sole way out of a dead end keeps `outline` although it
  only navigates, because it is the offered next step. Nothing else navigates with a border.
- **A ghost link is underlined** whenever it renders an `<a>` (`[a&]:underline` on the variant), so it
  reads as a link and not as loose text. A link carrying a badge underlines the **word only** — an
  underline reaches every flex item inside the link — so it takes `[a&]:no-underline` and wraps the
  label in an underlined `<span>`, as the hub links on `/kunden` do.
- Give a ghost link room — `justify-between` across the row, or the `CardAction` slot. Eight pixels
  from a bordered button it reads as that button's caption, not as a second thing you can do.
- **A destructive toggle wears `FOOTER_RED`** (`fold-row.tsx`) — the `destructive` variant's outline,
  kept red through the hover a ghost or outline toggle would otherwise give it. „Sperren",
  „Archivieren" and „Eintrag entfernen" share it; a fourth does too.
- **One name per destination.** A screen is called what it calls itself, everywhere it is linked.
- **Native `<input type="checkbox">` and `<input type="radio">` stay native** wherever the action
  reads the value as presence in `FormData`. Radix's `Checkbox` is a `button[role=checkbox]` and
  submits nothing. Style the input: `size-5 accent-primary` (`size-4` where it sits inline in a
  sentence).
- **Native `<select>` stays native**, styled from `selectClass()` in `src/app/select.ts` — one
  recipe, at `Input`'s height, so a row of them cannot drift. Radix `Select` submits nothing inside a `<form>` and is not
  reachable by `selectOption`.
- **Disclosures are `<details>`/`<summary>`, never `Dialog`.** At the counter the queue is waiting, so
  nothing may have to be dismissed before the next customer is served. `Dialog` also portals to
  `document.body`, so a spec reading inside a row stops resolving.

  ```tsx
  <details className="group">
    <ControlSummary testId="block-open">{de.customers.block.action}</ControlSummary>
  // src/app/disclosure.tsx — the button-shaped recipe, and the chevron, in one place
  ```

  **`w-fit` for a control, full width for a header** — a `<summary>` wrapping a `CardHeader` must not
  shrink to its content. `ControlSummary` is the first; a header fold spans the card and puts
  `FoldChevron` in the `CardAction` slot, which is the one column `CardHeader` places on the right.

- **A `<summary>` carries a chevron, and its `<details>` carries `group`.** Every disclosure here
  suppresses the native marker — a browser triangle is not a control's affordance, and the two engines
  draw it differently (ADR-012) — so something has to go back in its place. `FoldChevron` is that
  something: `ChevronDown`, `aria-hidden`, rotated by `group-open:`. Without it a fold reads as a dead
  card, and „Änderungsverlauf", „Bisherige Ausgaben" and „Im Archiv suchen" each did. Two of them
  bought the affordance back with a _sentence_ — „Ausklappen, um alle bisherigen Ausgaben zu sehen" —
  which is §8's rule paying rent for a missing 16px glyph; the chevron says it and both keys went.
  **A `<details>` that forgets `group` is a silent no-op**, so check a fold open as well as closed.

- **One exception: a confirmation that opens below a whole row.** The counter's header line
  („Ausgabe beenden", „Ausgabe verwerfen", US-41.3) and the mask's footer („Eintrag entfernen",
  „Sperren", „Archivieren", US-41.7) are `<button aria-expanded>` toggles — `ControlToggle` in
  `disclosure.tsx` — because a `<details>` draws its content inside its own box. The footer's are a
  `FoldRow` (`fold-row.tsx`): one open at a time, the panel right-aligned under the row. Same chevron,
  still nothing to dismiss, and the testid a spec clicks is on the toggle. Reach for it only where
  that is the problem; `BlockControls` and `ArchiveControls` stay `<details>` on the record and take
  `compact` for the footer.
- A `<details>` keeps `open` through any re-render, including a soft navigation to the same route.
  Put a `key` on the card so it remounts closed.
- **A control that resets a form navigates the document** — a plain `<a href>` inside the ghost
  `Button`, never a `Link`. Same family of bug as the one above: a soft navigation to the same route
  reconciles the DOM that is already there, and React writes `defaultValue`/`defaultChecked` on mount
  only, so every field the staff member has touched keeps its value against the new default. „Filter
  zurücksetzen" cleared the table and left all four filter controls reading the filters it had just
  dropped. Submitting a `method="get"` form is a document navigation already, which is why the apply
  path never showed it.
- **State seeded from a server prop does not follow it.** `useState(props.x)` reads the prop once, on
  mount; every later render leaves the state where it was. The same family again — and the one that
  bites on a page of several forms, because **any** write revalidates the route and hands every panel
  fresh props. Ask it of every client component that holds server data: _can another form's save
  change this component's props?_ Where the answer is yes, reseed it, one of two ways:
  - **A `key` on the component**, which resets it by remounting. Simplest, and wrong wherever the
    component owns a `useActionState`: the remount throws away the „Gespeichert." the staff member
    is reading. `renewal-form.tsx` gets away with it because the key is on a _child_.
  - **A value-keyed resync during render** — `household-editor.tsx`. Compare what the props _say_,
    never their identity: a mapped array is a new object on every render and would reset the form on
    every keystroke elsewhere on the page. Keeps the action state, so the confirmation survives.

  It was `updateCustomerDetails` writing the customer's name into their household row that made the
  household table stale: it went on showing the name from before the correction, and its locked row
  stopped recognising the customer and unlocked itself.

- A summary can label its own state with no client component: `group` on the `<details>`, then
  `group-open:hidden` on one word and `hidden group-open:inline` on the other. The words stay where
  they are — a glyph alone carries no meaning (US-03.4) — and the chevron joins them.
- **A folded control still needs its label where every other column keeps it.** What the summary says
  about itself is not the label. A `<summary>` is not labelable — use a `<span>` plus
  `aria-labelledby`.
- **A control that must be absent stays absent.** `return null`, not `disabled`. The exception is a
  control that **repeats down a table**: on the one row where it may not act, a cell that empties
  itself reads as a rendering fault rather than as a rule, and the rows below shift under the hand
  reaching for them. It stays, `disabled`, and the reason is stated once under the table — the
  household tables' „Zeile entfernen" on the customer's own row.
- **Destructive writes**: a closed `<details>`, a warning `Alert` inside it, a required reason
  `Textarea`, and a `destructive` submit disabled until a reason is typed. The disabled button is a
  courtesy; the use case is the guard.
- **Pending is `disabled={pending}` plus a German label swap.** No spinners, no skeletons.
- **A save button is named after what it saves.** Five buttons reading "Speichern" are
  indistinguishable by keyboard and by screen reader.
- **A multi-field data-entry form is saved on purpose: `onKeyDown={guardEnter}`** from
  `src/app/enter-guard.ts`. A form with one submit button submits on Enter in any field, which is
  right for a search box and wrong for a save. DF reported it from „Kunde aufnehmen": staff who type
  fast were registering households with the members still half-entered and the group still the
  proposed one, and that save consumes a customer number and issues a card. The guard hangs on the
  `<form>`, never on the document — the intake and the archive-search panel sit on the same screen
  and only the first one loses its Enter.

  It swallows Enter in a text field and a `<select>`, and leaves it everywhere it means something
  else: the `<textarea>` keeps its newline, a `<summary>` its disclosure, and the **submit button
  its activation**, so the form is still finishable without a mouse. Search boxes and the counter
  loop on `/ausgabe` — where Enter _is_ the interaction — take no guard at all; neither do the
  single-field confirm forms, which have nothing half-filled to protect.

## 7. Feedback

**Every write says what happened.** One component — `src/app/notice.tsx` — and no hand-written
`<Alert>` for an action's answer.

| Tone      | Means                                                   | Icon            |
| --------- | ------------------------------------------------------- | --------------- |
| `success` | It happened.                                            | `Check`         |
| `refusal` | It did not happen, and nothing is broken — here is why. | `TriangleAlert` |
| `error`   | It did not happen and something is wrong.               | `CircleAlert`   |

- All three are `role="status"`, overriding the `role="alert"` `Alert` hardcodes: an answer to a
  button somebody pressed is not an alarm. `Confirmation` is the `success` alias.
- **The tier comes from the typed `DomainErrorCode`** via `tierOf()` in `src/app/notice-tier.ts` —
  never from the German sentence, which is the thing most likely to be reworded. That file is an
  exhaustive `Record`, not a `switch` with a default, so a new domain error fails the build until
  somebody decides what it means. For an untyped Zod failure the rule is: _did a staff member type
  the bad value?_ A visible field is a refusal; a malformed hidden field is an error.
- **The notice renders beside its own button**, in the viewport, never as a floating toast.
- **A screen with several write controls shows one answer at a time.** Wrap it in `NoticeBoard` and
  have each control call `useNoticeSlot(id, answer)` — passing the action state object, not a
  boolean.
- **A control that its own write destroys cannot hold its confirmation.** Hand the message to a
  parent that survives, or redirect with a flag the page reads. A `redirect` to the URL the browser
  is already on moves no scroll, so the flag is what makes the navigation real. Flag constants live
  in a module with no directive — a `"use server"` module may export nothing but async functions.
- **A `redirect` out of a server action is a _soft_ navigation, so `autoFocus` does not fire
  again.** React reconciles an input that is already in the tree rather than mounting a fresh one,
  and `autoFocus` only fires on mount — so the field the redirect was supposed to hand back arrives
  empty and with the cursor nowhere. `key` it on whatever the redirect changed (the counter keys its
  Kundennummer field on the query and the hand-out just recorded). A plain `method="get"` form submit is a full document
  navigation and never needs this.
- **A form action clears every uncontrolled field it owns**, on refusal as well as success. Decide by
  **outcome, not by field**: _a save clears everything, a refusal keeps everything._ Three ways,
  cheapest first:

  | The form already…            | Then                                                                  |
  | ---------------------------- | --------------------------------------------------------------------- |
  | remounts on a save (a `key`) | make the fields controlled — the remount clears them                  |
  | unmounts on a save           | the same, and nothing has to clear them                               |
  | must show stored values back | carry the submission on the action state; `state.values?.x ?? stored` |

  Hand values back **raw, exactly as typed, never parsed**: the value the domain could not read is
  precisely the one that has to be seen to be fixed.

- **Controlled is not enough for a radio or a checkbox.** React keeps a controlled input's
  `defaultValue` attribute in step with its value and does **not** do the same for `defaultChecked`,
  so the reset restores the dot from the attribute the _server_ rendered while the unchanged
  `checked` prop makes React repaint nothing — the control rewinds and the state it is meant to show
  does not. Keep the default equal to the state on the input itself, which makes the reset a no-op:

  ```tsx
  ref={(node) => {
    if (node !== null) {
      node.defaultChecked = option === chosen;
    }
  }}
  ```

  Passing `checked` and `defaultChecked` together instead is a React warning, not a fix. No gate sees
  this one: it is a browser check or nothing.

- Mark a rejected field by the input's **`name`**, carried on the action state — never by
  string-matching the message. Reddened label, `aria-invalid`, `aria-describedby`, and a short
  `text-sm text-destructive` line under the control, alongside the form-level `Notice`. A refusal
  that names **no** field carries none, and marks nothing: a quota below the active customer count is
  a collision between two numbers, and marking one of them would call a value malformed that is only
  too small.
  - **The mechanism is `src/app/field-refusal.ts` and `src/app/field-mark.tsx`** — `FieldRefusal`,
    `marking()`, `problemAt()`, `summarise()`, `FieldRejection` and `useFocusFirstRefusal`. Do not
    write a second one. It existed twice, in two shapes, and that is precisely why three further
    screens shipped with no marks at all: there was nothing to reuse and nowhere obvious to look.
  - **Report every field the schema refused, not the first.** A form with a day per household
    member fails in three places at once, and one round trip per field is how an intake takes five
    submissions. A _domain_ refusal still names at most one, because a use case stops at the first
    rule broken — that asymmetry is honest, not a gap.
  - **The summary names the fields; the marks carry the problems.** Never the other way round: on a
    screen with three money boxes, „Kein gültiger Betrag." by the button names none of them, while
    the mark that knows which box it sits under would be saying nothing worth reading.
  - **Put the cursor in the first field named.** The summary is by the button and the field may be
    the whole form above it — 442px on `/einstellungen`, 1 600px on the registration, measured.
- **A write revalidates every screen that counts what it changed** — `revalidatePath` per screen,
  before the `redirect`, with a comment naming what on that screen moved. A `redirect` is a
  navigation, not a revalidation: it says nothing about the hub two clicks away whose badge is now
  wrong. The other half of the rule is that the list stays honest — when a screen stops counting
  something, the write that changed it drops the call in the same commit, or the comment beside it
  becomes the sentence the next reader copies.
- Server action shape: `"use server"` actions in `*-actions.ts`, the state as a discriminated union
  (`idle | <success> | error` with a `tier`) in a sibling `*-state.ts`, the form a plain
  `<form action={…}>` with `useActionState`. Actions validate with Zod, call **one** use case, and
  hold no rules.

## 8. Text

**The type scale.** Nothing a staff member reads is under 13px, and only badges and table heads go
that low; `tests/e2e/legibility.spec.ts` sweeps every screen for it. Weight does the work colour
used to: labels and titles are bold enough to find without a tint.

| Role                               | Size / weight       | Where it is set                    |
| ---------------------------------- | ------------------- | ---------------------------------- |
| Page title (`h1`)                  | 32 / 700            | `H1` in `src/app/shell.ts`         |
| Chapter heading above cards (`h2`) | 24 / 700            | `text-2xl font-bold` (§2)          |
| Card title, page section (`h2`)    | 19 / 700            | `CardTitle`                        |
| Body, fields, notices              | 16 (notices 15/500) | `Card`, `Input`, `Alert`           |
| Table                              | 15                  | `Table`                            |
| Field label                        | 15 / 600            | `Label`                            |
| Hint, description, a fact's label  | 14, muted           | `text-sm text-muted-foreground`    |
| `Stat` label / value               | 14/500 · 34/700     | `Stat` (the counter's tiles at 24) |
| Badge, table head                  | 13 / 600            | `Badge`, `TableHead`               |

- **German only from `src/i18n/de.ts`.** A new card title is a new key there, never a literal.
  Identifiers stay English.
- **A screen explains itself by what it shows; a paragraph saying so is not text, it is clutter.**
  Before writing a hint, an intro or a card description, ask the one question: _what does this say
  that the screen does not already show?_ „Berechnet aus den Geburtsdaten — nicht eingebbar“ under
  two figures that have no input beside them, „gilt sofort“ under a save button, a confirmation
  reciting that a replaced card is invalid — each answers **nothing**. Four people use this weekly
  and they are handed `docs/handout/`; they do not read the screen to find out what the software
  does. Text earns its place by naming something **invisible**:
  - a side effect — „Erinnerungen werden dabei auf 0 zurückgesetzt“
  - a one-way door — „Rückgängig machen nicht möglich“
  - what an **empty** field means — „Leer lassen: kein Maximalpreis“
  - an example that makes a free-text box answerable — „z. B. über die Nachbarin, dienstags
    vormittags“

  A window that closes and a rule the missing control would raise are invisible too, but DF chose
  terseness over the two warnings that stated them (US-42).

  This has now been cut back five times, and it grows back every time, because each sentence is
  reasonable **on its own** — it is only redundant next to the thing it sits under. So the test is
  never „is this true?“ but „where else does this screen already say it?“ Where the answer is
  „nowhere“, keep it and keep it to one sentence.

- Enum values become records keyed by the enum literal (`groups: { RED: "Rot", BLUE: "Blau" }`) so a
  screen writes `de.customers.groups[row.group]` with no mapping code.
- Parameterised strings are typed arrow functions. Pluralisation is written per string.
- **Every write control gets the trio**: action label, in-flight label, confirmation
  (`submit` / `submitting` / `saved`). Destructive ones add `confirm` and `reasonLabel`. A
  `reasonHint` only where it carries an example (`waitingList.remove`) or names where the words end
  up (`settings` — „im Änderungsprotokoll festgehalten“); the block and the archive have none,
  because „bitte verständlich schreiben“ is advice, not information.
- **A confirmation names the figures that are about to change and stops.** „Karte 7k1 wird ungültig.
  Neue Karte: 7k2.“ — not the rule about superseded cards. One that recites the rules is one that
  gets clicked past unread, which is the opposite of what a confirmation is for.
- Errors live in a per-section `errors` object keyed by cause, ending with `unknown`.
- **An amber or red box already means nothing was saved**, so no message says „Es wurde nichts
  gespeichert.“, and none says „Bitte erneut versuchen.“ — the button is still there. „Bitte die
  Seite neu laden.“ appears only where the screen is out of date (US-42).
- Where two screens state the same fact, write one key in terms of the other. Two phrasings of one
  number is how two screens come to disagree.
- Number and date **shapes** come from `src/i18n/format.ts` (dates in UTC, times in Europe/Berlin) and
  `src/domain/money.ts`. Never format inline.
- **An amount that runs two ways is written with a sign, never with a direction word.** „+2,00 €“ and
  „−2,00 €“, through `signedAmount` in `src/i18n/de.ts` — not „Guthaben 2,00 €“, not „2,00 € offen“.
  A sign scans down a column of figures where a trailing word does not, and it is one glyph at the
  distance a counter is read from. The glyph is U+2212, not a hyphen. The **zero case stays a word**
  — „ausgeglichen“, „genau“ — because a signed zero reads as an amount that happens to be nothing
  rather than as the state of being in neither direction. Two quantities are written this way today,
  the customer balance and a payment's standing; a third joins them rather than inventing a third
  vocabulary.
- Hints are siblings with `aria-describedby`, never `<span>`s inside the label — nested, they are
  concatenated into the accessible name.
- **A long label is a dictionary problem, not a layout one.** Shorter true words, not a wider box.
- Removing a column or a control deletes its keys in the same commit.

## 9. Accessibility

- **A `Card` is not a section and `CardTitle` is not a heading.** `querySelectorAll('h1,h2,h3')` must
  list every section title on the screen.
- **A label and its value stay in one node** — one `<p>`, or a real `<table>` with `<th scope="row">`.
  Two stacked `div`s leave a screen reader reading them as unrelated facts.
- Every input keeps a real accessible name. In a table of repeated fields the column heading names
  the column, not the cell — put the full name on the input as `aria-label`.
- `<label htmlFor>` + `<Input id>`, never a nested `<label><control/></label>`. Generate the id with
  `useId()` unless a spec reaches the field by CSS id, in which case the id is load-bearing.
- Submit buttons keep distinct accessible names.
- Colour never carries a meaning on its own — the active nav item is marked two ways (a 3px rule and
  bold type) for the same reason the word always accompanies the chrome (§5).
- **The keyboard's position is always visible** — the one focus mark of §1. A component that draws
  its own focus state draws it as an outline, so it cannot fall out of step with the rest.
- `Label` and `Dialog` are `"use client"`. In a server-rendered form with no interactivity, a plain
  `<label htmlFor>` styled like `Label` — `text-[15px] leading-5 font-semibold` — is the better trade.
- A constant shared across the server/client boundary belongs in a module with **no** directive: a
  string exported from a `"use client"` module arrives as a client-reference proxy, renders nonsense
  into the attribute, and throws nothing.

## 10. What a restyle may not move

The unit suite covers `src/domain` and `src/application` only, so `src/app/` changes are invisible to
it. Playwright is the only thing that will tell you.

- **Every `data-testid` stays on the element whose text content it had** — on the **value**, never
  the label. Assertions are exact `toHaveText`; a testid must never come to contain its own label.
- **`data-*` state attributes and load-bearing classes travel with their element** — `data-verdict`,
  `data-tier`, `whitespace-pre-line`.
- **`-error` in a testid means _the answer was no_, not _the red tier_.** A refusal wears
  `<feature>-error` in both tiers and the tier rides on `data-tier` on the same locator.
- Keep `<main>`, the `<h1>`, and every id JS or a spec reaches by.
- `getByLabel` must keep working; the nav's five labels and `aria-current="page"` are a contract.
- Several specs assert `toHaveCount(0)`, not `toBeDisabled()`.
- A sweep asserting `Kundennummer: 1` owns its separator — tidying `Feld: Wert` into `Feld Wert`
  turns it red with a failure that names no testid.
- Folding a control a spec fills or checks costs spec edits: give the `<summary>` its own testid and
  have the spec click it **for real**, never `evaluate(d => d.open = true)`.

## 11. Doing the work

- **A restyle touches JSX structure and `className` only**, and its proof is the e2e suite passing
  untouched. Changing what a screen _says_ is a second commit; anything needing a spec edited is a
  third and wants its own argument.
- **Drive every screen with the `playwright-cli` skill** — building it and reviewing it, not only
  when asked to test one. Not a substitute for the e2e suite: the suite proves the contracts hold,
  `playwright-cli` is how you find out whether the screen is any good.

  ```bash
  ps aux | grep "[n]ext-server"   # kill any leftover by pid — `pkill -f` can kill your own shell
  npm run build && npm run start -- --port 3100 &
  playwright-cli open http://127.0.0.1:3100/<route>
  playwright-cli snapshot     # read this, not just the screenshot
  playwright-cli console      # must be 0 errors
  ```

  > `next start` serves the build it booted with, and a leftover server will answer on the port with
  > the old screen. Kill and restart after every build, and prove which build you are looking at
  > before measuring anything.

- **Never end the pass on a fresh load.** After the write you came to look at, make a **second write
  from a neighbouring form** and read the first panel again — without reloading. A reload reseeds
  every client component from the server, which is exactly what hides a panel that has stopped
  following the record (§6, state seeded from a server prop). One save then one look is the whole
  difference between a review that finds this and one that does not; it is how the household table
  came to be shipped showing a name the record had already corrected.
- What to check beyond "it looks right": every section title is a `heading` and every field a named
  `textbox` in the snapshot; the writes are **exercised**, not only rendered; the viewport still holds
  the confirmation after the click (measure the button's own rect either side, not just
  `window.scrollY`); `documentElement.scrollWidth - clientWidth` is `0` at ~1440, ~800, ~390 and at
  both sides of any breakpoint introduced; and the thing that matters still dominates.
- **Look at the narrow side of every breakpoint, not only the design width.** Both e2e devices are
  1280×720, which is exactly the `xl` breakpoint, so the suite only ever sees the wide side of it —
  and DF do not work maximised, Safari remembers a page zoom per site, and a scrollbar takes its width
  out of what a media query is answered against. A rule that only holds at 1280 holds for nobody. Ask
  `getComputedStyle` what the breakpoint actually changed, then hit-test the first row beneath any
  sticky element (§3).
- Driving real flows writes to `data/fd.db`. That is fine — say so, and `npm run db:demo -- --reset`
  puts the demo register back.
- **Done is** `npm run lint && npm run typecheck && npm run test:coverage && npm run build`, then
  `npm run test:e2e` **and** `npm run test:e2e:webkit` with no test edited, then the `playwright-cli`
  pass above.
- **A change that must not change the look is proved by a screenshot diff**, not by eye: shoot the
  screens from the old build and the new one with `playwright-cli screenshot --full-page` and compare
  the pixels. That is how moving the Kontrast-Theme's literals into tokens was shown to leave every
  screen identical — and how it caught that Tailwind v4's `red-700` is not v3's `#b91c1c`.
- **A day is typed, never picked.** Every calendar day uses `DateInput` (`components/ui/date-input.tsx`)
  with the placeholder from `de.day.placeholder` — never `<input type="date">`. The native control
  lets the _operating system_ decide which segment is typed first and, in Chromium, silently clamps
  an impossible month into a valid one; both reached DF before
  [ADR-013](../architecture/adr/013-type-calendar-days-as-tt-mm-jjjj-instead-of-using-the-native-date-input.md).
  When you drive a date in a spec, **type it** (`pressSequentially`) at least once: `fill()` assigns
  the value and proves nothing about entry.
- **And one look in real Safari, on a Mac.** DF run the application in Safari
  ([ADR-012](../architecture/adr/012-support-safari-and-chromium-based-browsers-and-gate-both-in-ci.md)),
  and the WebKit gate is not the same thing: Playwright ships the engine without Apple's shell, so
  the macOS `<input type="date">` picker — the most common field in this application — is not
  something CI can see. Open the screen you built in Safari and use its date fields before calling it
  done. An engine-conditional branch in `src/` is not the answer to what you find there; if the two
  disagree, the markup is usually the thing that is wrong.

**One standing exception.** `/kunden/[id]/karte` is the single screen not converted to the primitives.
Its outsized type is US-02.4's "legible across a desk", not a style choice — do not normalise it.

## 12. Icons

> **An icon is a second channel, never the only one.** It repeats a meaning the words already carry,
> or it makes one control findable among identical ones. It never carries a meaning alone.

Numbered last so the eleven sections above keep their numbers — a hundred and fifty `§n` references
across `src/`, `tests/` and `docs/` point at them — but it is read alongside §5, §6 and §7, which is
where icons actually land.

### The library

**`lucide-react`, and only `lucide-react`** (§1). Not because it is better, but because a second set
means two drawing grids on one screen: heroicons outline is 24px at 1.5 stroke, lucide is 24px at 2,
and four shadcn primitives — `dialog`, `checkbox`, `dropdown-menu`, `select` — already render lucide
glyphs structurally rather than decoratively. A heroicons chevron beside the lucide chevron `Select`
draws is a visible weight mismatch: the icon version of the three-treatments-of-red problem
`notice.tsx` was written to end. **Changing the library is an ADR, not a styling tweak.**

### The three roles, and no fourth

A new icon extends one of these rather than inventing a role of its own.

1. **Tone inside a coloured box** — `notice.tsx`'s three answers, and the counter's status chip
   beside the action button (`VerdictChip` in `counter-lookup.tsx`, US-41). The box is tinted, the
   word states the meaning, and the glyph repeats it. **„Ausgabe frei" gets no chip**: the green
   button is the signal, and the verdict is said to screen readers only. A chip appears only for an
   exception, in one of four tones — amber for an expired certificate that still serves, solid red
   for a refusal, and `bg-muted` for a number nobody holds and for a household who has already
   collected, which are not signals; only the traffic light gets the colour budget.
2. **Affordance inside a control** — what the control does, or that it opens rather than acts. This
   is where almost every icon on these screens lives.
3. **Relation between two values** — the `ArrowRight` between „Auf der Karte gedruckt" and „Haushalt
   heute". It does real work: nothing else on that screen says the left box is the _before_.

### One glyph, one meaning

The registry, so a second use cannot quietly contradict the first — the same discipline
`src/app/accents.ts` imposes on colour (§5).

| Glyph                      | Means                                                                                 | Role     |
| -------------------------- | ------------------------------------------------------------------------------------- | -------- |
| `Check`                    | it happened / clear to serve / collected                                              | tone     |
| `TriangleAlert`            | refused, and nothing is broken                                                        | tone     |
| `CircleAlert`              | it did not happen and something is wrong                                              | tone     |
| `CircleHelp`               | no such household                                                                     | tone     |
| `BellRing`                 | not yet ticked — the campaign reminder (US-40)                                        | tone     |
| `MessageSquareWarning`     | a note to heed — the counter's banner, a name in a list, the record's note (US-51/54) | tone     |
| `Search`                   | search — the filter box and „Nachschlagen"                                            | afford.  |
| `UserPlus`                 | take a household on                                                                   | afford.  |
| `Users`                    | the waiting list                                                                      | afford.  |
| `IdCard` / `CreditCard`    | the cards due list / reissue this card                                                | afford.  |
| `Printer`                  | tick this card off as printed                                                         | afford.  |
| `Undo2`                    | take back what was just done — a printed tick, today's hand-out („Eintrag entfernen") | afford.  |
| `Ban`                      | block — a refusal, not a locked record                                                | afford.  |
| `Archive`                  | archive the household                                                                 | afford.  |
| `SquarePen`                | edit what is already written                                                          | afford.  |
| `FolderOpen`               | pick a file from this computer — „Sicherungsdatei auswählen" (US-48)                  | afford.  |
| `Plus` / `X`               | add a row / take a row off an unsaved form                                            | afford.  |
| `ChevronDown`              | this folds (`FoldChevron`, §6)                                                        | afford.  |
| `ChevronRight`             | opens the list — a `ListLink` (§4)                                                    | afford.  |
| `Download`                 | saves a file to this computer — the customer list (US-52)                             | afford.  |
| `ArrowRight` / `ArrowLeft` | before → after / back to the list                                                     | relation |

`X` is the one glyph with two meanings — a verdict tone on `/ausgabe` and a row control on three
other screens. It is tolerable because the two are different roles at different scales and **never
share a screen**; check that still holds before spending it a third time.

`X` and not `Trash` on the row controls, deliberately. At the moment of the click nothing is deleted
— the row leaves an unsaved form — and on the settings table nothing is deleted even on save, because
a superseded version is kept as read-only history. More to the point, a bin would be the only bin in
an application whose central rule is that nothing is thrown away (no `onDelete: Cascade`, archive
rather than delete), and consequence here is carried by a confirmation step, not by a glyph.

### The two rules that keep the accessible name still

1. **Decorative beside a label** → `aria-hidden="true"`, label untouched.
2. **Replacing a label** → `aria-label` from the **same `de.ts` key**, so the accessible name does not
   move. Required, not optional, wherever the column heading is empty (§9) — „Zeile entfernen" is
   the control's only name.

Both hold because an **inline SVG contributes no `textContent`**. That is why an icon is never a text
glyph (`›`, `▾`): a character would land in the accessible name and turn every exact-text assertion
red. It is what let sixty-odd icons land across nine screens with **no spec edited**.

### Size and spacing

Inside a `<Button>` or `buttonVariants`, an svg with no `size-*` class is sized by the base —
`size-4`, `size-3.5` at `size="sm"`, `size-3` at `xs` — so **do not set a size**; let the control
decide. Add `data-icon="inline-start"` or `"inline-end"` and the variant tightens the padding on that
side. A standalone icon outside a control carries an explicit `size-4` and `shrink-0`. One that leads a
row or a banner, where it stands for the whole line, is `size-5` (`note-attention.tsx`, the download
on Übersichten).

### Where deliberately no icon

This list matters as much as the others: clutter grows back because each addition is reasonable **on
its own** (§8 makes the same argument about sentences). The test is the same one — _what does this
glyph say that the screen does not already show?_

- **Status and certificate badges in the register.** §5 says count how many rows will wear it; at 240
  rows these are texture already, and a lock beside „gesperrt" says nothing the word does not.
- **The Rot/Blau group badges.** Colour plus word _is_ the rule (US-03.4, ADR-017). A third channel is
  noise.
- **`Stat` tiles.** §4 gives the tile to the figure; a glyph competes for exactly the attention the
  tile exists to capture.
- **The nav bar.** Five items, five distinct German words, hit constantly. An icon would put a
  decoding step in front of the one control that must be instant, and there is no crowding to relieve.
- **Every „… speichern" button.** A floppy or a tick repeats the German verb. §6 already solved these
  by naming each save after what it saves.
- **The name links in the register.** A trailing chevron per row is texture, and the row already
  lights up on hover.
- **„Filtern" and „Filter zurücksetzen".** The first sits beside a search box already wearing a
  glyph; the second would spend `X` a third time for no gain.
- **The backup reminder** on Start and beside the last Ausgabe (US-48.8). Amber standing state, not
  an answer to a button, so `TriangleAlert` would say „refused" — and the sentence and its „Jetzt
  sichern" button already say everything.

### The favicon

DF's horn and apple in the green of their own logo, `#316e1d` — an identity, not a signal, so it
stays outside §5. `src/app/favicon.ico` holds **two drawings**: `favicon-small.svg` at 16, 32 and
48 px, where three ribs would blur into one, and `favicon-large.svg` at 64 and 256 px.
`apple-icon.png` is 180 px and square because Apple rounds the corners itself. The sources are in
`docs/guideline/icon/`. **Do not add an `icon.svg`**: a browser that prefers it would scale one
drawing to every size.
