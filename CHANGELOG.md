# Changelog

All notable changes to Aurelian Lite are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/), and the project aims to follow
[Semantic Versioning](https://semver.org/). Each released version is also published as a
downloadable single-file build under [Releases](https://github.com/aurelian-risk/aurelian-lite/releases).

## [1.8.1] — 2027-01-01

Taxonomy schema 10, unchanged.

### Changed
- **Adding a document outside an open study** asks which study it belongs to. A new study is
  started only when chosen, under a name given to it; before, one was started and named after
  the file.

## [1.8.0] — 2027-01-01

Formatted texts, a report to hand on, and a Flow view that follows one relationship at a
time. Taxonomy schema 10, unchanged. Anyone who opens studies, catalogues or STIX bundles
from others should update: see Security.

### Added
- **Formatted long texts.** Descriptions, justifications and the perimeter show paragraphs,
  line breaks, bullets, numbered items, bold and italic. Tables and study cards show about
  four lines and the rest on a press; the detail view and the report show all of it. Stored
  texts are unchanged; the format is in [docs/text-format.md](docs/text-format.md).
- **Risk summary** beside the full report: the risks in scope with their ratings, the matrix
  and the treatment plan.
- The HTML report has contents to navigate by and can be downloaded as a single file. The
  Markdown report links its chapters and writes its tables and kill chains as Markdown.
- The risk matrix shows all risks on their way from the inherent to the residual position.
- Study cards count business assets, scenarios and measures, with a preview of the records.

### Changed
- **Flow** starts with the five workshops and follows the direct relationships of a selected
  record. A record opens in its workshop, and the way back leads to the same place in Flow.
  Selecting several records at once is gone.
- The stakeholder table and the threat map show the four EBIOS RM ratings. Ratings nobody
  filled in, the four or exposure and reliability, no longer take up columns.
- Strategic scenarios open with the recorded paths; suggestions are one press away.
- A text has one size in a table, folded and open.

### Security
- **Text from a study could become markup in the HTML report.** A description or a name that
  contains HTML, for instance from an imported file, was live in the report, which opens in
  the application's origin. Headings, tables and links in a text also changed the document
  around it. The report now shows record text as it was written, in HTML and in Markdown, and
  the HTML report admits no script from its content.

## [1.7.0] — 2026-12-31

One attack with several damages, controls from STIX as a catalogue, and a new interface.
Taxonomy schema 10; earlier studies are read and upgraded in place, and a study that names
no further damages keeps its figures.

### Added
- **One attack, several damages.** A kill-chain step names the feared events it *leads to*;
  the chain forks, or one damage comes before another. An attempt runs the chain once. Each
  damage has its own bar and its own steps to get past, direct losses add up, the follow-on
  loss counts once per attack. The quantification and the report list each damage with its
  share of successful attacks, its frequency and its mean annual loss.
- **Joining scenarios.** Operational scenarios that begin with the same steps and end in
  different damage are offered to be joined into one attack, with the consequences listed
  first. The second scenario goes out of scope; nothing is deleted.
- **Excluding a proposed attack path** with a reason. It is recorded as a scenario out of
  scope, stays in the log and the report and is not proposed again.
- **Controls from STIX as a catalogue.** Objects of a STIX bundle are read as requirements
  with framework, reference and category, or as measures. From chosen starting points the
  relationships lead to everything that becomes a record, with a count. Requirements the
  study already holds are recognised by their reference.
- A check on risks rated below the gravest damage their kill chain names.

### Changed
- **New interface**: paper and ink colours in a light and a dark theme, light by default;
  the risk matrix and the threat map with numbered marks beside a readable list; loss
  curves, calibration, radar and graph with full names; layouts from 390 px width up.
- The German interface keeps the EBIOS RM terms, among them feared event, stakeholder and
  risk source, in English.
- Text in tables, chains and diagrams can be selected and copied.
- Strategic scenarios can be filtered by recorded, in need of review and suggested; a scenario
  names the further damages it leads to.

## [1.6.0] — 2026-12-30

Workshop 3 as EBIOS RM describes it, and ratings nobody gave no longer shown as given.
Taxonomy schema 9; earlier studies are read and upgraded in place, every new field is
optional.

### Added
- **The pair on the strategic scenario.** *Pursues* names the target objective the scenario
  serves. The form offers the objectives of the chosen risk source; choosing one without a
  source sets the source. A check reports an objective that belongs to another source.
- **Ecosystem threat map.** Four ratings per stakeholder - dependency, penetration, cyber
  maturity, trust - give the threat level (dependency × penetration) / (maturity × trust)
  and its zone, in the table, the detail panel, the map and the report. The zones begin at
  2.5 and 1 and are set per study beside sector and size. No level without all four ratings.
- **Scenario candidates.** Where a target objective, a feared event and a stakeholder's
  access meet at one business asset, the path is offered and adopted with one press. A check
  names the scenarios that do not follow from workshops 1–3, the tab says why. The list
  can be narrowed to one feared event, and the check on unused feared events opens the
  candidates of each.
- **Security need** of a business asset: any of confidentiality, integrity, availability and
  traceability. A check compares it with the impact of the asset's feared events. The field
  type behind it, several options of one list, is available in the taxonomy editor.
- **A reason for being out of scope**: deferred, rejected or not applicable, beside the
  switch, in the table filter and in the report.

### Changed
- Strategic scenarios that share a pair and a feared event stand together, in the tab and in
  the report: one scenario of the method, one attack path per record.
- The risk source's category and its check say that a supply chain is a path, modelled as a
  stakeholder, and that the category belongs to the actor behind it.

### Fixed
- **A scale nobody has rated reads as a dash**, in the tables, the detail panel, the asset
  heat map and the report, instead of as its lowest step. A risk without both ratings is
  listed below the risk matrix instead of standing in its lowest corner.
- **The form of a new record recorded ratings nobody gave**: every scale started at its
  second step and was saved with it. New records start unrated. Values recorded that way
  cannot be told from chosen ones and are left as they are: records created by hand in
  earlier versions need looking through. A new measure left unrated counts
  as very strong and fully rolled out, as an unrated measure always has.
- **The form of a new record picked options nobody chose**: every list started at its first
  entry and was saved with it. New records start with a dash; the scope switch still starts
  in scope. A new measure without a type counts as preventive, one without a status as
  implemented, as such measures always have.
- **OSCAL catalogs are read by label.** Where a publisher identifies controls and groups by
  UUID and carries the readable identifier in a `label` property, reference and category take
  the label; the id is kept as a property. Requirements imported from such a catalog earlier
  keep the old identifier until the catalog is imported again; the import then offers the
  readable ones, and each change is logged as a system update.
- Importing a study without a change log wrote entries without a date. Its records are
  entered as imported.
- The import preview says that a file carries no change log, instead of reporting one that
  does not hold up.
- `catalogs/README.md` describes the current import path and formats.

## [1.5.1] — 2026-09-20

### Changed
- **The workshop bar is one row.** Seven equal steps on a shared baseline, the open one
  underlined in its colour; the three study-wide views as a switch on the right. Where
  the full names do not fit, the workshops carry a short name declared in the taxonomy
  instead of a cut-off one; below 900 px only the open workshop keeps a name.

### Fixed
- *What each measure buys* laid its columns out in seven equal widths, so the class and
  state ran into the money; the columns now size to what they hold, and the reading
  line sits inside the panel's margin.
- A table scrolled sideways painted its pinned title column over the workshop's accent
  bar, and the scrollbar's track over the panel's rounded corner; the accent stays above
  the column, the scrollbar is thin on a transparent track that stops short of the corners.

## [1.5.0] — 2026-09-15

Threat intelligence in, and ATT&CK v19 under everything. Taxonomy schema 8; earlier
studies are read and upgraded in place.

### Added
- **STIX 2.1 import.** *Import data…* recognises a STIX bundle - ATT&CK, a MISP or TAXII
  export, a vendor report - and opens it in columns: the bundle's types, a type's objects
  (a large type cut by tactic or by letter), an object's relationships with the objects
  under each. A row opens the next column, the box beside it chooses; a relation that
  runs both ways leads back rather than opening a fifth column; a search runs across the
  whole bundle by name, id, alias, sector, tactic and text. Chosen objects are projected
  by rules declared per STIX type (`src/profile/ebios/stix.ts`): actor → risk source with
  scales from the STIX vocabularies, technique → kill-chain step under its tactic (a
  revoked technique read through to its successor), campaign → operational scenario,
  mitigation → security measure; what is not mapped is named with why. The landing
  shows where the records go, the chain they make in tactic order, what the bundle
  connects among them (a layered picture; a box tells its relations), what they touch
  in the study (same name or alias: create beside it or update; same technique or
  mitigation: noted), and the records with every field editable. A record's id follows
  the STIX object's, so a second import updates rather than doubles. `npm run test:stix`;
  `samples/stix-story.json`, an invented bundle valid against the OASIS schemas;
  [docs/stix-import.md](docs/stix-import.md).
- **Copy for LLM closes with the records as the import reads them**: the data-model
  excerpt of the types involved and the records as `studies: [{id, entities}]`, so an
  answer in that shape - pasted, fenced in Markdown or not - goes straight into
  *Import data…* additively. `npm run test:llmcontext`.
- **Checks**: a step under a tactic ATT&CK has retired, a step under a technique ATT&CK
  has replaced.

### Changed
- **ATT&CK v19**: the tactic vocabulary is the matrix's (Defense Evasion → Stealth and
  Defense Impairment); a stored vocabulary gains the new tactics in matrix position and
  keeps the retired one on the steps that carry it. The technique reference is generated
  from the ATT&CK STIX bundle - all 697 techniques and sub-techniques, 149 revoked ones
  kept with their successor - instead of a curated subset; the mitigation table with it.
- An enum value the vocabulary no longer lists stays visible in the form as "not in the
  list" instead of falling silently on the first option.
- The additive review says `untouched` for what the file does not mention, and lists
  only what changes.
- The data menu leads with Import; the button reads *Import / Export*.
- The loss-distribution axis thins its labels to what fits.

## [1.0.0] — 2026-09-13

The quantification programme of September 2026: every calibration table graded and
sourced, every measure with a strength, a cost and what it fails with, detection as a
race against the clock, and the method written up in [docs/method.md](docs/method.md).
The data format grows (taxonomy schema 7); earlier studies are read and upgraded in place.

### Added
- **Sensitivity per scenario.** Each factor — six inputs and every defended gate — pinned
  to the ends of its band in turn, the rest held; a tornado names what the number hangs
  on. Under the loss distribution and in the report.
- **Your own record** in the calibration: years, organisations pooled, operations seen
  per actor class. Rate = (n + ½) ÷ (years × organisations); replaces base rate, sector
  and size for that class; grade "own".
- **Organisation size** on the study: base rate ×0.73 / 1 / 1.6 / 2.5 (Eurostat
  `isoc_cisce_ic` 2024, Cyentia IRIS 2025).
- **Loss magnitude drawn lognormal**, points read P5 / median / P95; bands anchored on
  IRIS 2025 and NetDiligence 2025. The sample's ransomware scenario lands at 0.05–0.1
  loss events/yr, inside the Eurostat/IRIS band.
- **Fails with** on a measure: steps whose strongest defence names one cause are drawn
  with one position per attempt — two gates on one cause are worth one.
- **Strength** on a measure: 0.4 / 0.65 / 0.85 / 1 of the ceiling, unrated = very strong.
  All 35 library entries rated with evidence (Google MFA research, Marsh McLennan /
  Cyentia 2023, M-Trends 2026, ASD Essential Eight).
- **Cost, one-off and yearly**, on a measure. Panel "What each measure buys": annual loss
  avoided today and once complete, per year and per euro, ranked; one-off cost over 3 years.
- **ATT&CK mitigations** on a measure (Enterprise v19.2, reduced to the bundled
  techniques; library sets 27 of 35). Checks: a preventive measure on a step its
  technique does not answer to; a hard-to-prevent step defended only preventively.
- **Detection as a time race.** Caught iff alert + response < the attacker's remaining
  time to the objective, drawn per attempt: step days by tactic, alert days by detective
  strength, response days by the study's **response readiness** (four levels). Anchors:
  M-Trends 2026 dwell 14 d median, 9 d internal, 25 d external, hand-off 22 s. Results
  say "seen and still reached the objective"; check "watched, but never in time".
  Constants 0.35 (detection) and 0.20 (response floor) retired.
- **Calibration in four chapters**, folded; fine tuning one fold deeper.
- **One search across the study** (Ctrl/Cmd-K): table-filter rules, hits as rows with
  workshop, type and field; a hit opens its row, lifting any filter or fold in the way.
- Column menu on every table; wheel zoom and drag pan on attack paths; the whole Initial
  Access tactic in the technique list; calibration technique tables accept any ATT&CK id.

### Changed
- **`docs/method.md`** rewritten: ten sections, the control-effect model in full, the
  shipped calibration with source and grade per table (21 tables: 3 measured, 6 derived,
  11 judgement, 1 own), the limits, the sources with their terms.
- **Sector rows from two sources** (Sophos, IRIS): healthcare ×1.25, finance ×1.25,
  manufacturing ×1.05, education ×1.4, technology ×1.3, energy ×0.8 for criminal actors.
- Mitigation tiles: one figure per tile, planned hatched and counted in words; one set of
  colour bands for screen and report; risk-matrix cells the same size.
- Report: external links open in a new tab; computes with the study's own calibration.
- Sample study: measures rated, MFA on the step where the credential is used, size and
  readiness set.
- Loss-distribution axis: labels thinned to what fits once a lognormal tail spans eight
  decades.

## [0.6.11] — 2026-09-10

### Added
- **A table can be ordered by any of its columns.** Three steps per column: ascending,
  descending, and back to the order the records were written in — that last one is a state
  worth being able to return to, which a two-way toggle makes unreachable. The order comes
  back with the reader, like folding and the choice of columns, and stays out of the study.
  Four kinds of column would be wrong if compared as text and are not: a scale orders by
  its number rather than its label, an enum by the order its options are declared in, a
  number as a number, and a reference by the title its chip shows. An empty value sorts
  last whichever way the column points — a hole is not a small value.

### Changed
- **An empty section says what fills it.** On a study somebody has just created that is
  every panel on the screen, and "No business assets yet." left them with no next act; it
  now names the button above that adds the first.
- **A refused "add" names both ends.** The field a reference sits in is usually named after
  the type it points at, so the old reason said the same word twice: `Create a Business
  Asset first — required by "Business Asset"`. It now says which record needs which, and it
  is no longer painted as an error: a precondition is not a failure.
- **The one disabled button that gave no reason gives one** — and there are two different
  reasons it can be off.

### Fixed
- **A distribution handle can be hit.** Painted at 14 px and grabbed at 24, without growing
  the dot that has to stay small for the curve to be visible. The lane header in the flow
  view carries its full name, which at 1280 px it was losing.

## [0.6.10] — 2026-09-05

### Added
- **The key ring is reachable from the export.** Addressing a file to a recipient needs
  their public key, and the only way to get one onto the installation was a panel in the
  change history — so the one thing the reader came for was the one thing they could not
  start there. "Manage keys…" opens the same ring the seal panel shows: create a key, save
  either half, load one back, name someone else's. Back returns to the export with every
  choice as it was.

### Fixed
- **A recipient chosen from a ring that had just changed could be dropped silently.** The
  export menu read the named keys once when it was drawn, so a key added while the dialog
  was open resolved to nothing when the file was addressed; a key forgotten while it was
  open stayed ticked. The ring is read when it is used, and the selection follows it.

## [0.6.9] — 2026-09-01

### Added
- **An export can be packaged as an archive.** One zip holds the study as readable JSON and
  the source documents beside it - the PDFs and Word files a study argues from, which until
  now were dropped once their text had been extracted. Encrypted the same two ways as any
  other export, on the bytes rather than as base64, so a 200 kB archive grows by 162 bytes
  instead of a third.
- **One dialog decides an export**: which studies, what goes in, whether it is a single file
  or an archive, what the file is called, and who may open it. Each option states its size.
  The menu used to ask for the format, the password and the recipients as well, and a dialog
  beside it asked several of the same things again.
- **The public keys travel with a portable export**, so the seals in a study can be checked
  by whoever receives it. Public keys only; the sender's private key never leaves.
- **A stored source file can be saved back out**, and the browser asks where it goes.

### Changed
- **The document text is no longer written into the JSON export.** Extraction has already
  put what it found into the data model; the raw text after that is bulk. Measured on a
  corpus of 40 documents at 150 kB: 6.2 MB of JSON with the bodies against 9 kB without.
  Text and files travel in the archive instead, where they compress to about 45%.
- **A study is never exported without its data model.** It costs 3 kB compressed and is
  constant, while a record built on a model the recipient does not have is imported and
  then never shown - no register exists to draw it in. Files of that shape are still read,
  and the import now says which types and fields will not appear.
- **The report reads in the language it is shown in**, including the option values and
  ratings it prints. Risk quantification stays in English throughout.
- **Switching language re-seeds the sample study** in the new one, and asks first where that
  would discard work.

### Fixed
- **Two legends in the report drew their labels on top of each other.** Both computed a
  width instead of measuring one; the outcome ring counted the label but drew the label and
  a figure. Wrong in English too, and only visible once German made the words longer.

## [0.6.8] — 2026-08-31

### Added
- **The interface is available in German**, with a language switch in the sidebar. Which
  language is shown follows, in order: the choice made there, then what the browser asks
  for, then English. The choice is kept outside the study, so it is never recorded as an
  edit to the analysis.
- **German covers the taxonomy as well as the chrome** - 7 workshops, 12 registers, 85
  field names, 13 rating scales. Nothing stored is translated: an export still carries
  `Reduce` and `in scope`, and a study reads the same in either language. English on
  purpose: the ATT&CK tactics, the sector names, the NIS2 and NIST CSF requirement titles,
  and risk quantification.
- **The sample study is in German too**, and follows the reader - but only while it is
  untouched. Once a record has been changed it is left exactly as it is.

### Changed
- **A multilingual embedding model is on offer for extraction**,
  `paraphrase-multilingual-MiniLM-L12` (~120 MB, 50 languages). Extraction matches a
  document against the taxonomy's English labels, so other-language sources were read
  across a language barrier. Over six reference documents: a German audit report goes from
  2 of 17 expected entities to 8, the whole corpus from 28 of 62 to 35. Five times the size
  of the default and about twice as slow; nothing downloads until it is chosen.

### Fixed
- **The dialog before a delete or a scope change is drawn in the window.** It was laid out
  against the panel it was raised from, so on a long register it appeared below the fold.

## [0.6.7] — 2026-08-30

### Added
- **Excel workbooks import directly.** `.xlsx` is read where it is dropped — no library, no
  saving it as CSV first. A workbook usually holds several sheets, and the published control
  catalogues put the controls behind a cover page, so the dialog asks which sheet is meant
  instead of taking the first one.

### Changed
- **Columns are mapped on evidence, not on the first heading that matches.** What a column
  CONTAINS now weighs as much as what it is called — an identifier is short and unique, a
  category repeats, a description is long. Against seven catalogues as their publishers ship
  them, 26 of 28 fields land correctly where 14 did. A column that is blank throughout can no
  longer feed a field, and a column that repeats every twenty rows is not taken as a title.
- **The "Suggest with AI" button is gone.** Over those same seven catalogues and both bundled
  embedding models it improved no mapping and spoilt two, and it was wrong on exactly the
  columns the rest of the mapping already gets wrong.

## [0.6.6] — 2026-08-29

### Changed
- **Scope is one switch with one rule.** The `Disable` button beside Edit and the in-scope
  switch in the table wrote the same field with the same two values, but by different rules:
  the button carried the dependants out with the record, the switch left them behind — so a
  strategic scenario could sit outside the perimeter while the operational scenario
  implementing it stayed inside. The button is gone. The switch now asks when something
  hangs on the record, carries what cannot stand without it, and stays a single click where
  nothing is affected (28 of 62 records in the sample study).
- **A refusal can be overruled.** Where something still in play points at the record, taking
  it out is refused and the records are named — but that is a judgement about the perimeter,
  not an impossibility, so the dialog offers to take them out too. What that costs is the
  closure and it is stated: for one asset in the sample, 7 records stand in the way and 8 go
  in all; for a business asset, 2 in the way and 11 in all.
- **Only entering the flown tree moves the view.** Selecting from outside centres on the card
  that was clicked; a further click inside rearranges the cards but leaves the ground where
  it is, nudging only when the new card would otherwise sit behind the lane headings or off
  the edge. The tree used to be rebuilt around each new focus, so every click threw the view
  — usually upward — and cost the orientation the tree is there to give.

### Fixed
- **A new record started outside the perimeter.** Every enum took its first option as a
  default, and for the scope switch the first option is "out of scope" — so a record was
  created outside the analysis, counted by nothing, and nothing said so. New records now
  start in scope; ordinary enums keep their first option.
- **The first row of every lane in the flow view was behind the mask.** The strip over the
  lane headings is opaque for its first 44 pixels and fades out at 60, while the lanes began
  at 34 — so the top card of each lane sat under it before anything had been scrolled or
  selected: twelve cards in the sample study, at rest. The space is now reserved in the
  layout rather than corrected afterwards.

## [0.6.5] — 2026-08-29

### Added
- **Deleting asks first, and says what it will take.** A record can require another one, so
  deleting cascades — measured on the sample study, removing a single risk source takes 13 of
  62 records with it: two target objectives, two strategic scenarios, an operational scenario,
  six kill-chain steps and a treatment. That happened on one click, unannounced. The dialog now
  names what goes with it, what merely loses a reference to it, and offers disabling instead;
  the warning and the deletion read the same traversal, so what is listed is what happens.
- **A deleted reference leaves a mark.** Where a record pointed at something that has since
  been deleted, the field shows the old name struck through rather than falling silently
  empty. Read back out of the change log — a deletion clears the reference, so the record
  itself no longer knows — which leaves the data model, the exports and the state
  fingerprints untouched.

### Changed
- **Selecting travels to the card rather than jumping to it**, and no row of the flown tree
  ends up behind the lane headings — the limit sits on the scroll, so it holds for every row
  at once rather than only for the card that was clicked. Clearing the selection returns to
  where it started: the left edge, the top, and 1:1.

### Fixed
- **The in-scope switch said the opposite of what the model counted.** A record whose scope
  had never been set displayed "out of scope" while every count, chart and figure included
  it: the cell asked whether the value said "in scope", the model asks whether it says "out
  of scope". Silence means in use, and the cell now says so.

## [0.6.4] — 2026-08-28

### Added
- **Records can be taken out of scope instead of deleted.** A `Disable` button sits beside
  Edit in the detail view of every type. What the analysis said about a record is part of the
  record, so it stays and is ignored by every figure rather than being removed. Before it
  goes, the dialog says what hangs on it: what has to go with it (an operational scenario
  cannot stand without its strategic scenario), what stands in the way (a step that would be
  left pointing at an asset the study no longer considers), and what merely loses one of
  several reasons. A relation within a type — a kill-chain step pointing at the step before
  it — states an order, not a need, and is not counted.
- **The flow view can be pulled back from.** The wheel zooms between 35% and 160%, dragging
  the background pans, and both axes scroll. Selecting a card centres the view on it.

### Changed
- **The report quantifies only what was opted in.** Scenarios that were not chosen for the
  Monte-Carlo run no longer carry monetary figures into the document.
- **Attack paths fit on a sheet that ends.** The middle column used to grow with the study —
  ninety boxes came to 2772px. The rows are compressed to a floor where both lines of a box
  still fit, and what even that cannot hold is left out and said so, rather than drawn on top
  of itself.
- **Muted text meets the contrast small text needs.** The two greys used for table headings,
  hint lines and sublines were short of 4.5:1 in both themes, measured at their worst call
  site on the ground they are actually drawn on.
- **Panels are plain rather than frosted.** The background blur sat on eight surfaces that are
  always on screen and dominated everything else: switching tabs ran at a median frame of
  44ms, against 16.6 without it. It is kept where a surface is small and short-lived —
  dialogs, menus, the overlay.

### Fixed
- **The flow view no longer throws its cards about.** Away from 100% the cards were carried
  past their place and snapped back; the ribbons were drawn where a card belonged rather than
  where it was being shown; a zoom left the arrangement behind; and selecting could send the
  sheet sideways to a scroll position that no longer existed. The tree now has a fixed place
  in the sheet and the view is scrolled to the clicked card, which lands in the middle, clear
  of the lane headings and in view. The move itself runs at 1:1, where the two scales agree.
- **Selecting travels to the card rather than jumping to it**, and no row of the tree ends up
  behind the lane headings — the limit is on the scroll, so it holds for every row at once,
  not only for the card that was clicked. Clearing the selection returns to where it started:
  the left edge, the top, and 1:1.
- **Every card in the flown tree can be scrolled to.** The tree is positioned with transforms,
  which do not extend the scrollable area, so a column reaching past the sheet's own height
  hung where no scrolling could follow — six cards, overhanging by up to 406px. The sheet now
  grows to hold what it is showing.

## [0.6.3] — 2026-08-25

### Added
- **A node you move in the relationship graph stays where you put it.** It used to spring
  back to its computed place on release, which made a correction by hand impossible. Where
  something has been moved, a button offers the way back. Like the folded groups and the
  chosen columns, this is remembered outside the study.

### Changed
- **The graph keeps its nodes apart.** After every focus change the layout relieves what
  the arcs cannot fit, deterministically and without moving the focus nodes that carry the
  structure. The room a node needs is measured against its label - wide and flat, not
  round - and a label near the edge turns inward instead of being cut off.
- **A relation is labelled once, not once per line.** Nine edges that all say "protects"
  said it nine times, in the middle of the graph where they piled up; each fan now carries
  its relation once, and every edge still names it under the pointer.
- **The quantification says where a share comes from.** The panel behind "attacker not
  capable enough" now shows the four terms as one bar, both ranges on a single scale, and
  the draw the simulation actually makes - a single demand figure against three attacker
  figures could not be reconciled with the result.
- **The study's sector says what it did to the attack rate**, including when it did
  nothing: the sector is matched by name, so a value this calibration does not know changes
  no figure. That is now stated where the rate is broken down, and a sector kept from
  elsewhere stays visible in the picker instead of being silently replaced.
- **Changing the sector, name, organisation or scope of a study is recorded** in the change
  log like any other change. The sector selects the base-rate exception behind every
  attempt rate, so altering it moved every risk figure and left no trace.

### Fixed
- **Escape closes a dialog.** Ten dialogs took a click on the backdrop and ignored the key.
- **Two tables carried a column with nothing in it** - no header, no content, and a share
  of the width. Removed, and every table is now checked for it.

## [0.6.2] — 2026-08-24

### Added
- **A table shows the columns you want.** Any table whose columns ask for more width than a
  normal window has now offers the choice of which to show. The choice is kept per table and
  per study, outside the study itself, alongside what is folded away and how the rows are
  grouped.

### Fixed
- **`npm run test:list` runs again.** The script had been left behind when the test it runs
  grew a second module, and stopped before running anything.

### Changed
- **A column is as wide as what it holds.** Every value column used to be 150px, whatever
  was in it: a column of two-word badges paid for room it did not use while a column of
  linked records wrapped its rows to ten lines. Columns are now sized by field type, chips
  in a cell are clipped to a readable stub with the full title as their tooltip, and headers
  wrap at spaces instead of being cut off. At a 1280px window, four of twelve tables still
  scroll sideways where eight did; at 1440px, one where four did.
- **A wide table keeps its title column in view.** Scrolled sideways, the first column stays
  at the edge, so a row still says which record it belongs to.
- **The report is set as the document it is.** Tables written as prose - document control,
  the change record, the treatment register - were being set as the table of figures the
  quantification uses, which right-aligned owners, dates and reasons against the edge of the
  page. Figures line up on the right; words do not. Registers of more than a dozen records
  print as a table rather than a headed block each, dozens of rows are set to fit a page,
  and in print a table repeats its header on every page while rows and cards no longer break
  across one.

## [0.6.1] — 2026-08-23

### Changed
- **The compliance matrix survives a navigation.** Arriving at it in the beat before the
  study has finished loading now leaves the view intact rather than blank.
- **The keys dialog keeps each key on its own row**, so the password field sits with the
  private key it protects rather than beside the public one, which needs none.

## [0.6.0] — 2026-08-22

Sealing a study, checking one against the key it was sent with, tables that stay as you
arranged them, and a report that says what the model computes.

### Added
- **A study can be sealed.** A seal signs the head of the change log, so altering anything
  recorded before it needs the private key — where the hash chain alone only proves the log
  is consistent with itself, and anyone holding the file can recompute that. Seals are
  entries in the chain, so a later one covers the earlier ones.
- **A seal is checked against the key it claims.** Three states, named rather than implied:
  *verified* (signature valid, history intact, and the key is one you have named),
  *signature valid · key not named*, and *does not check out*. The middle one is a task, not
  a warning: compare the fingerprint by some route other than the file, name the key, and
  the same seal reads as verified.
- **An imported file is checked before it is taken in.** The import dialog shows who sealed
  it, up to which entry, how many changes followed, and whether the key is known — and
  offers to check it against a public-key file you already hold. A key that does not match
  says so, naming both fingerprints. What the seal was worth is then written into the
  chain itself, because a seal cannot be re-verified once it has been re-chained into a
  receiving log.
- **Public and private keys are files.** The private one is saved encrypted with a password;
  the public one carries its own fingerprint, and a file claiming one it does not have is
  refused.
- **An export can be addressed to a key instead of a password.** A password has to reach the
  recipient somehow, and in practice travels the same way the file does. One content key
  encrypts the study once and is wrapped per recipient; a second recipient costs a few
  hundred bytes, not a second copy. The recipient list is readable in the file, so someone
  can see whether it is for them.
- **Tables stay as you arranged them.** Which groups are folded away and which field a table
  is grouped by survive leaving the tab and coming back. Kept outside the study on purpose:
  a fold belongs to whoever is reading, and a study that recorded it would carry it into
  every export and into the change log.
- **A launcher script**, next to the built file: serves the app from a local address, and
  with `--llm` runs a local model server that answers on the same one.

### Changed
- **The report speaks the model's language.** It says what becomes of an attack attempt —
  blocked, detected in time, or through to the objective — and where on the chain attempts
  end, instead of an averaged coverage figure. A step counts as defended only where
  something stops or catches an attacker there; each measure names the class it acts
  through, and a step held only by damage control says so.
- **The loss curve is read as frequencies.** "One year in fifty costs more than €X" rather
  than a density whose vertical axis nobody quotes, and the years with no loss at all are
  stated instead of hidden in the shape.
- **Each factor says what your measures did to it** — one branch per effect class, with a
  gate measured in steps rather than as a percentage, because a gate is not a multiplier.
- **Tables in the report render as tables.** Document control and the change record arrived
  as paragraphs of vertical bars.
- **Chain defence sits with the operational scenarios** whose chains it is about.
- **A catalogue import reads what the parser reads.** The gate in front of it judged the
  text by splitting raw lines, so a control text running over several lines — or simply
  carrying a comma — was refused as "not a catalogue" while the parser behind it read it
  without complaint. NIST SP 800-53 and OWASP ASVS were both refused this way.
- **Escape closes a drop-down.**

## [0.5.2] — 2026-08-19

The table toolbar became one thing, and a field with two states is now a switch rather
than a form.

### Added
- **A two-state field renders as a switch in the cell.** Selecting a requirement no longer
  means opening the record: the cell is pressed and the state flips, with a hover preview
  of what the press would take. The compliance table declares its scope field this way, so
  a seeded framework arrives out of scope and is taken in one press at a time. Such a field
  sorts to the front of the filters, since what it records is usually what you filter by.
  Only a recorded state sets a record back: a study written before this release says
  nothing about the switch, and everything in it stays in use. What is set back is left
  out of the completeness checks as well, so a seeded framework reports the study rather
  than itself.
- **A field can be locked in one direction while something depends on it.** A measure
  placed on an attack step is in use by that very fact, and switching it out would leave
  the study saying two things at once — the switch is refused in that direction and names
  what holds it, naming the records rather than counting them. Switching a record in is
  never refused. Putting a measure on a step
  switches it in by the same reasoning, so one taken from a catalogue no longer sits on the
  chain switched off. A measure not in use fulfils nothing in the coverage matrix or the
  framework radar either.

- **The catalogue is reachable where a measure is missing.** "From a catalogue…" is the
  last entry of a kill-chain step's own measure list, rather than a button elsewhere on the
  page: what is chosen there arrives already covering that step and in use. A custom one
  starts the same way.
- **What points at a record is grouped by who points and through which relation.** An asset
  a hundred requirements name was a flat wall of chips; it reads "Requirements — applies to
  (93)" now, largest group first, with the first twelve shown and the rest one press away.

### Changed
- **One table toolbar, used everywhere.** The toolbar moved out of the entity tables into
  a component of its own and now serves the coverage matrix as well. A facet is a menu
  rather than a row of every value it holds, so the whole bar fits on one line however many
  values a field has.
- **The facet counts follow the current filters.** Which fields and values are offered
  stays fixed by the whole table — chips that appeared and vanished as you filtered would
  move under the pointer — but the numbers narrow, and a value left with nothing reads zero
  instead of disappearing. A field is counted ignoring its own selection, because its
  values are alternatives: having picked one, the others must still show what picking them
  instead would give. The row count beside a table's name likewise shows what is shown of
  how many.

## [0.5.1] — 2026-08-14

### Added
- **A body can be built from several columns.** A document read as a list rarely puts one
  entry's text in one place — a clause-numbered standard leaves the term, its definition
  and its note in separate detected columns, and mapping a single one threw the rest away.
  Parts that only repeat one already taken are dropped, so a reader that puts the whole
  entry in both title and description no longer doubles every record.
- **The sections a document is divided into can be dropped.** A standard numbers its
  introduction like its clauses, so it arrived looking like a requirement. Sections are
  listed with their counts; all are kept until you say otherwise.
- **Re-classify a candidate in the extraction dialogue** from a dropdown on its row. The
  row moves to the type it now belongs to and keeps its selection; on import only the
  fields the new type declares are carried over.
- **Each candidate opens the passage it came from**, with 900 characters either side and
  the matched sentence marked. The sentence alone rarely settles whether a match is right.
- **A modelling panel above the catalogue-backed tables**, showing what the catalogue
  itself says applies here, derived and accounted for.

### Changed
- The report takes its heading from the taxonomy's and the product's own names instead of
  strings fixed in the generator, and carries a control block stating what it was made from.

## [0.5.0] — 2026-08-14

Long tables became usable, catalogues arrive in the form their publishers issue them, and
the licence changed.

### Added
- **Search, facet filters and grouping on every table** past eight rows. What can be
  filtered or grouped by is read from the data rather than declared: a requirement's
  framework and category are plain text fields, and they are the two worth grouping by.
  Values within one field are alternatives, different fields must all hold, and rows
  without a value form their own group instead of disappearing.
- **OSCAL catalogue import.** OSCAL is NIST's model for control catalogues; NIST publishes
  SP 800-53 in it and the BSI its Stand-der-Technik library. Groups, controls nested inside
  controls and prose split across parts are read, and a catalogue's own named properties
  are carried into any taxonomy field of the same name — so an import can fill more than
  title and identifier without a mapping step.
- **Documents that are not tables are read as lists.** A PDF whose text is one entry per
  identifier is recognised as such, with the identifier scheme derived rather than
  configured. Measured against nine published documents from six publishers.
- **A product profile** (`src/profile/`) holding what makes this build what it is — its
  identity, taxonomy, sample study and bundled catalogues — so the engine underneath
  carries no product knowledge.

### Fixed
- **A chosen PDF or Word file is extracted, not read as bytes.** The file picker accepted
  neither, and a file chosen anyway put its compressed streams into the preview.
- **A document is classified before it is parsed.** Arbitrary text used to be read as a
  delimited table and turn into hundreds of rows of noise that looked like a result; input
  that is not a catalogue is now refused, with the reason.

### Changed
- **The licence is now the Mozilla Public License 2.0**, replacing MIT. Releases up to and
  including v0.4.6 stay MIT for anyone holding them; the change applies from the next
  release on.

  MPL-2.0 is copyleft per file. Files carrying `SPDX-License-Identifier: MPL-2.0` stay
  under it, and modifications to them have to be available. Files you add are yours, under
  a licence of your choosing — a proprietary product can be built around this without
  opening it. `npm run spdx:check` reports any source file without the marker.

  What is new in practice: the distributed `index.html` states where its source can be
  obtained, as section 3.2 requires. The banner at the top of the file carries it.

### Added
- `TRADEMARK.md` — what may be done with the name without asking. The licence covers the
  code, not the name.

## [0.4.6] — 2026-08-13

What a measure is worth, and what a second one on the same step adds, is now visible and
adjustable.

### Changed
- **Implementation levels are a parameter**, weighing 0 / ⅓ / ⅔ / 1 in line with the
  scale's own labels, and editable like every other band. Studies that record partly
  rolled-out measures will see their residual figures move.
- **Explanations rewritten for readers without a background in the method.** Each section
  states the idea it rests on before any number: an attack needs a level of skill to get
  past a step, a measure raises that level, and skill is expressed as a rank among
  attackers. The parameter texts run to 490 words where they ran to 1,047.
- **Effect strengths are grouped by the class of control they belong to** — detective,
  corrective, deterrent, avoidance — each with the channel it acts through, instead of a
  flat list of nine figures.
- **Sector notes state what is specific to each sector**, with the published figures where
  they exist, and say why there is no rate adjustment where none applies.

### Added
- **A defence-in-depth curve** showing how many of every 100 attempts get through a step
  as measures are added, switchable by implementation level. It makes the trade visible:
  four half-rolled-out measures let 26 through where one finished one lets 7.
- **A control-parametrization panel in the Treatment workshop**, holding the parameters
  that decide what the measures recorded there are worth.
- **Every row of the attempt break-down opens its own derivation**: the measures behind
  the figure with their roll-out and status, how they combine, and how that becomes the
  skill an attempt has to clear.
- **A section in the method note** on what a measure is worth and what a second one adds.

## [0.4.5] — 2026-08-09

Attempt rate and resistance are derived from the modelled scenario instead of being
rated. The parameters they use are editable in the app.

### Changed
- **Attempt rate replaces contact frequency × probability of action.** Derived as base
  rate (actor class × sector) × tempo × throughput × target pull × reachability. The two
  former factors are not separable from available data: outside exposure-driven attacks
  one of them is structurally 1. Six previously unread fields now feed the derivation:
  actor category, resources, relevance, target objectives, entry technique, study sector.
- **The likelihood rating is no longer an input.** It is compared against the model's own
  result and flagged where the two differ by more than one level.
- **The bar an attempt must beat is derived from the kill chain** — entry cost, tooling
  maturity, count of distinct tactics, dwell requirement — instead of from the difficulty
  rating. Resistance is therefore contributed only by modelled measures. Access granted by
  a stakeholder lowers the entry cost. Scenarios without a modelled chain continue to use
  the difficulty rating.
- **Splitting a step still leaves results unchanged.** The new terms use a maximum over
  tooling maturity and a count of distinct tactics.
- **Parameters revised against published figures.** Sector multipliers 1.4–1.8 → 1.10–1.15:
  victim counts have no denominator, and incidence among comparable organisations differs
  by tens of percent rather than by factors. Valid accounts as an entry route 0.8 → 1.2,
  the most common initial-access vector rather than the rarest. Control strengths
  unchanged, now with published support.

### Added
- **Calibration section in the Quantification workshop.** 14 parameter tables, each value
  on a track with its default marked, reset per table or as a whole. Each table states its
  question, its effect, its source, and its basis: *measured* (published figure,
  derivation documented), *derived* (published figure plus a stated assumption) or
  *judgement* (no published figure). 6 of 14 are measured or derived. Stored on the study
  and included in its export.
- **Sector selection in the scope workshop**, with the rate exceptions it triggers.
- **Text export of the quantification for a language model**: model rules, parameters in
  force, each derived term, the chain with its measures, results, and stated limits.
- **Derivations shown in the factor popups**: the attempt rate as its multiplication, the
  bar as its four contributions.
- **Three completeness checks**: risk source without a category, risk source without a
  target objective, chain whose first step names no technique.
- **`docs/calibration-sources.md`**: the derivation behind each default, the anchors
  considered and rejected, and the remaining limitations.

## [0.4.1] — 2026-08-06

The change history becomes one hash-chained log per study instead of a separate history
per record. Studies written by earlier versions are migrated on load.

### Changed
- **Deletions are recorded.** A per-record history died with the record it described, so a
  deletion could not be logged anywhere. The log now belongs to the study; a record's
  history is that log filtered by id. Deleted records keep their name and type in the
  timeline, and a cascade also records the references it cleared on the records that
  survive.
- **The log is bound to the data.** Each entry carries a fingerprint of the record's values
  after the change, and entries are consecutively numbered. Editing a value in an exported
  file, adding a record to it, or truncating the log now shows up as *changed outside the
  app* / *not in the log* rather than passing unnoticed.
- **Imports continue the chain rather than replacing it.** Both the additive and the
  destructive mode append to the receiving study's log. A destructive import records the
  records it drops as deletions instead of discarding the history that shows the
  replacement happened.

### Added
- **An imported file is verified before you confirm it.** The preview says whether the
  file's own log is complete and matching, broken at a given entry, or leaves records
  unaccounted for - and what the selected mode will do with it. The verdict is written into
  the entry that records the import, so a chain that had to be re-established is never
  mistaken later for one that was always intact.
- Incoming entries are **adopted**, so a colleague's history stays visible after an import.

## [0.4.0] — 2026-08-05

Security measures no longer all mean the same thing to the quantification, and the kill
chain is now the calculation rather than documentation beside it. **Risk figures move
compared with 0.3.x** — this is a method change, not a refactor.

### Changed
- **A measure now acts through the mechanism it works by.** *Preventive* measures block an
  attacker at the step they cover, *detective* ones can interrupt the intrusion before it
  reaches its objective, *corrective* ones are damage control (they reduce the loss, not the
  chance of it), *deterrent* ones reduce the number of attempts, and the new *avoidance*
  class removes the exposure itself. Previously every measure was counted as resistance —
  which claimed, for instance, that backups make ransomware less likely to succeed.
- **The kill chain is traversed instead of averaged.** Each attempt walks the chain in
  order, honouring the `all` / `any` prerequisites of every step. Only steps that something
  defends are hurdles, so describing a chain in more detail never makes it look safer, and a
  control on a route the attacker does not need is correctly worth nothing.
- **Recalibrated against reference situations.** Ordinal ratings now map to deliberately wide
  bands, so a single step on a 1–4 scale shifts the outcome instead of deciding it, and no
  configuration of controls reduces a capable attacker to zero. The calibration is held in
  place by automated tests.
- **Residual risk and the coverage views read the same model** as the risk figures. A
  treatment that only buys recovery now moves a risk *down* the matrix, not left.

### Added
- **Where the attempts are stopped** — out of every 100 attacks on a chain, how many are
  stopped by the scenario itself, how many at each step, and how many reach the objective.
- **Chain defence ring** — blocked / detected in time / reaches the objective.
- **Explain any figure** — the tactic tiles open the full working; the factor popup walks the
  chain step by step with each measure and its effect class.
- **Seven new quality checks** built on the effect model, including kill chains defended by
  detection alone and monitored chains with no way to respond.
- Loss event frequency is also given as a return period ("about one loss event every 32
  years"), which is the readable form for a rare event.

## [0.3.7] — 2026-08-04

### Changed
- **Relationship graph** is now a focus / ego-network: one entity at the centre with its
  neighbours around it, plus a searchable, workshop-grouped index of every entity on the left.
- **Flow view** — thinner connectors and column headers that freeze while you scroll (`Esc` clears
  the selection).
- First workshop renamed **“Assets & Scope”** (was “Foundation”).

### Added
- **Multi-focus compare** (Shift-click), **inspect vs. double-click to re-centre**, and
  **draggable nodes** that spring back into place.

## [0.3.6] — 2026-08-03

### Added
- **Security-measure catalog** — the **+ Security Measure** button now offers a bundled, curated
  library of common controls (MFA, network segmentation, EDR, backups, security awareness, …) plus
  the free frameworks (NIS2, NIST CSF, NIST 800-53) as measure sources — the same catalog picker
  requirements already had. Pick from a catalog or create a custom measure.
- **Framework / catalog import** (Documents) — a **semi-deterministic** importer for requirement
  *and* measure catalogs. Paste or load a table (CSV / TSV / JSON), map its columns to fields
  (auto-detected, with an optional embedding-assisted **Suggest with AI**), then pick which rows to
  add. Values are read **verbatim**; the embedding model only *assists* column mapping — it never
  extracts field values. Robust to quoting, multi-line cells, BOM, `,`/`;`/tab delimiters and
  non-ASCII content.

### Changed
- **Asset-criticality heatmap** — tiles now share a uniform height, so they pack together without
  ragged gaps between different-length names; an expanded tile widens to two columns instead of
  spanning the whole row.

## [0.3.5] — 2026-08-03

### Added
- **Change history & Timeline** — every create and edit is recorded in a per-entity,
  hash-chained, tamper-evident audit trail (with editor and an optional note); integrity is
  verified on load, and a global **Timeline** view lists all changes. The history travels
  inside the exported bundle.
- **Import diff / merge** — preview exactly what an imported revision *adds, changes or
  removes* (per entity, with editor, time and comment) before applying it, in additive or
  destructive mode.
- **Attack Paths view** — a read-only projection of all operational-scenario kill chains onto
  their target assets, highlighting **choke points** (pass-through assets that several chains
  converge on — the highest-leverage place to add a control). A collapsible sub-section of the
  Operational Scenarios workshop.
- **Kill-chain attack graph** — a step may declare predecessors, turning the linear chain into
  a DAG with AND/OR joins: earlier steps within a scenario, or a step from *another* scenario to
  model a **cascade**. Choices that would break the forward escalation or create a cycle are
  hidden, so the graph stays acyclic by construction.
- **Importable requirement catalogs** — an IEC 62443-3-3 starter and a documented catalog
  format for bringing your own frameworks.

### Changed
- **Deterministic export** — bundles are written with sorted keys and stable YAML so successive
  exports produce clean, review-friendly git diffs.
- **Workshop navigation redesigned** as a colour-coded 1→7 stepper with a clearer active state;
  the view tabs (Flow / Graph / Checks) are set apart as secondary.
- Rating scales: the risk matrices and quantification now adapt to any scale length.
- Added project governance docs (CHANGELOG, MATURITY).

## [0.3.1] — 2026-08-01

### Changed
- **HTML report:** entity attributes are now rendered as elevated *field chips* (caption + value)
  instead of a flat line of text, with a polarity-aware **severity level bar** on rated fields
  (criticality, likelihood, gravity, difficulty, …).
- **HTML report:** kill-chain **techniques are grouped under their operational scenario** — a
  numbered "Kill chain" sequence per scenario with tactic and MITRE ATT&CK® technique chips —
  instead of one flat block. Inline `code` renders as a chip.
- Repository keywords/topics focused on cyber risk analysis (removed generic implementation tags).

## [0.3.0] — 2026-08-01

### Added
- **Monte-Carlo risk quantification** — an own, fully offline simulation engine producing an
  annual-loss distribution (loss-exceedance curve, percentiles); every factor derived
  parametrically from the study inputs and traceable back to them; opt-in per operational scenario.
- **Treatment & residual risk** — ISO-27005-style decision (reduce / accept / share / avoid) per
  risk; residual position on the matrix derived from kill-chain coverage.
- **Defense-in-depth coverage** — kill-chain step coverage weighted by each measure's implementation
  level *and* lifecycle status, with saturation.
- **Quality checks** — a completeness linter surfacing gaps (uncovered steps, untreated risks, …).
- **Word / PDF corpus import** — fully offline text extraction (bundled PDF.js for PDF, native
  decompression for `.docx`) with automatic source attribution.
- **Optional AES-256 encryption** of exports.

### Changed
- Markdown/HTML report is fully offline (inline attack-flow and kill-chain SVGs — no CDN).
- Asset-criticality heatmap sits between the business- and supporting-asset tables.
- Event-flow swimlane centres vertically on the clicked node and keeps horizontal scroll on refine.

## [0.2.0] — 2026-07-30

### Added
- MITRE ATT&CK® kill-chain mitigation view (measures mapped onto kill-chain steps).
- Compliance mapping — bundled NIS2 and NIST CSF requirement catalogs + coverage/traceability matrix.
- Analytics: asset heatmap, threat-actor and framework radars, coverage charts.
- Richer, print-ready HTML report.

## [0.1.0]

### Added
- Initial public release: EBIOS-RM-inspired workshops, taxonomy-driven entity model, interactive
  knowledge graph, likelihood × severity risk matrix, and on-device embedding-assisted extraction.
- Offline, single-file, private by design.

[0.3.6]: https://github.com/aurelian-risk/aurelian-lite/releases/tag/v0.3.6
[0.3.5]: https://github.com/aurelian-risk/aurelian-lite/releases/tag/v0.3.5
[0.3.1]: https://github.com/aurelian-risk/aurelian-lite/releases/tag/v0.3.1
[0.3.0]: https://github.com/aurelian-risk/aurelian-lite/releases/tag/v0.3.0
[0.2.0]: https://github.com/aurelian-risk/aurelian-lite/releases/tag/v0.2.0
[0.1.0]: https://github.com/aurelian-risk/aurelian-lite/releases/tag/v0.1.0
