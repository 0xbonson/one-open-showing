# Scope, evidence and credits

Sources checked on December 30, 2026. The seven downloadable schedules are fictional. The separate Seattle exercise reuses public start times with simulated OC decisions. No theater partnered with or endorsed this project.

## Seattle rehearsal

On December 30, 2026, the [SIFF Cinema Uptown listing for Werwulf](https://www.siff.net/cinema/in-theaters/werwulf) showed a 120-minute runtime and the following local starts. This is a dated observation. The ticket page changes over time. The project uses only these timing facts from the listing.

- Wednesday, December 30 at 12:45 PM, 4:35 PM and 7:45 PM
- Thursday, December 31 at 2:30 PM and 6:15 PM
- Friday, January 1, 2027 at 12:45 PM, 4:30 PM and 7:45 PM
- Saturday, January 2 at 12:45 PM, 4:30 PM and 7:45 PM
- Sunday, January 3 at 12:45 PM, 4:30 PM and 7:45 PM
- Monday, January 4 at 4:15 PM and 7:45 PM
- Tuesday, January 5 at 4:15 PM and 7:45 PM

We modeled this span as an opening week at a fictional qualifying venue. We supplied the release date, room, eligibility, caption availability, Wednesday promise, Thursday draft and Saturday arrival and ride home. These assumptions do not describe SIFF’s operations or any attendee. We did not check SIFF for compliance.

With Wednesday at 7:45 PM protected, the second OC start must be in the opening weekend window. Friday has one qualifying evening start. Saturday and Sunday each have three. All seven preserve all 18 start times and require the same two label changes. A guest available Saturday from 6 PM to 10 PM can attend the 7:45 PM show. It ends at 9:45 PM. A 9:30 PM pickup would rule it out. The arrival and pickup times are fictional. [Try the decision](index.html#seattle).

## What changed in Washington

The [John Waldo Act, RCW 49.60.540](https://app.leg.wa.gov/RCW/default.aspx?cite=49.60.540) was enacted in 2025 and took effect January 1, 2026. The timing model uses subsections (2) and (6). The draft OC label follows (7). Treat the statute as authoritative.

- Staff must determine eligibility. The weekly model assumes an indoor theater with compatible digital projection, a film produced and distributed with open captions and at least five scheduled screenings of that title at that venue across its run. The operator controls, operates, owns or leases at least five Washington theaters. Count locations, not screens.
- Smaller operators can opt into that schedule or follow the separate request route in (3), with a screening within eight calendar days of a request. The app does not manage requests. Drive-ins are exempt under (9).
- In each of the first two release weeks, at least two OC screenings are needed. At least one starts in the Friday evening or weekend window. Each later week needs one in the permitted window, which now also includes Monday through Thursday evenings.
- The statute describes starts between 5:59 PM and 11:01 PM Friday, 10:59 AM and 11:01 PM Saturday and Sunday and, in later weeks, 5:59 PM and 10:01 PM Monday through Thursday. This prototype uses whole minutes strictly inside those bounds. It holds listings if any selected start lies on an endpoint and excludes those starts from suggestions. The weekly model uses consecutive seven-day periods from the entered release date. Verify unusual releases, midnight crossings between weeks and clock changes manually.
- The app assumes overlap is avoidable and checks for a non-overlapping pair at the same venue for the same film when two are needed. Subsection (6) recognizes an exception if avoiding overlap is impracticable. Staff must evaluate it. Each show uses the same occupied length. Check trailers, special events, turnover and other titles separately.
- Working closed-caption equipment, a website contact, advertising dates and times with OC in the same manner as other screenings and retaining sufficient records for at least one year remain staff responsibilities under (1), (5), (7) and (8). A printed sheet is a working note. The tool does not certify compliance or store records.

## Evidence and limits

- [SIFF in Seattle](https://www.siff.net/open-caption-screenings) describes Tuesday and Sunday matinee programming. [The Grand Cinema in Tacoma](https://www.grandcinema.com/accessibility/) describes Wednesday and Sunday open captions. These pages show how venues explain availability. They do not establish which statutory route applies or whether any screening was scheduled incorrectly.
- [Washington Senate bill report](https://lawfilesext.leg.wa.gov/biennium/2025-26/Htm/Bill%20Reports/Senate/5486%20SBR%20LAW%20TA%2025.htm) summarizes testimony about caption equipment, clearer labeling and small-town attendance concerns. Testimony is context. The final statute supplies the thresholds.
- [Mountain State Spotlight, June 14, 2026](https://mountainstatespotlight.org/2026/06/14/deaf-hard-of-hearing-open-captions/) describes children in West Virginia struggling with caption glasses that fit poorly or lost power. That account explains why on-screen captions can matter. It cannot measure scheduling errors in Washington.
- [Ready Theatre Systems](https://rts-solutions.com/features/film-scheduling) describes scheduling, copying dates and assigning amenities. This prototype takes a proposed week and tests its OC labels under timing constraints. No integration or claim of market exclusivity is implied.

## What was reused and who did what

The entrant chose the US focus, required a current 2026 problem, supplied competition and design references and challenged the original evidence and interface. OpenAI Codex assisted substantially with research, the choice of the scheduling problem, design, implementation, original illustration and scenario work, tests, writing and demo production. No manual field testing by the entrant is claimed.

An earlier project iteration explored lending individual caption devices. This version retains the working title, original film illustrations, icon and parts of the demo production work. It develops an earlier Washington timing experiment into an editable weekly planner with fixed promises, a search for changes, a staff review and repeatable tests. The earlier loan scenario is outside this version.

[DM Sans](assets/dmsans-OFL.txt) and [DM Serif Display](assets/dmserifdisplay-OFL.txt) are bundled under the SIL Open Font License 1.1. The demo uses actual prototype states, an illustrative cinema scene, a reconstructed pointer, edited captions and synthesized wave and click effects. Chrome and Playwright captured the interface. Node.js, Python and FFmpeg supported tests and production. No film footage, cloned voice, user records or external music are used. The app makes no model calls.

The visual references supplied by the entrant included MotionSites, Recent and 60fps.design. The planner uses original poster layouts, a Seattle skyline drawn in SVG and browser transitions. No gallery assets or site templates are bundled.

## Audience comparison

The twelve sample responses and the cost assumptions are fictional. They reuse only the Seattle starts and duration identified above. No health or rider data was collected. The service prototype uses Node.js built-in HTTP, cryptography and SQLite modules. The optional container description references the official Node image. No container image is bundled. The second walkthrough uses captured app screens, original text and silent transitions. The design, implementation, sample data, tests, pilot proposal and video were developed with substantial Codex assistance.
