# One Open Showing

A ride is booked for Friday at 5:30 PM. The theater promised open captions, but the second screening overlaps the first by half an hour. Which show can staff change?

[Try the schedule](https://0xbonson.github.io/one-open-showing/app/index.html) · [Watch the 68-second walkthrough](https://0xbonson.github.io/one-open-showing/) · [Compare audience choices](https://0xbonson.github.io/one-open-showing/app/community.html)

![Friday schedule with two overlapping open-caption shows](media/Friday.png)

## Try it in a minute

* Preview a fix. Saturday at 2 PM works without changing a single start time.
* Choose **Two promises**. Protecting both Friday screenings now requires a third captioned show.
* In the audience desk, choose **Keep both times**. Nine of twelve simulated responses fit. Compare who gains and who loses when staff move a caption label instead.
* In the [Seattle exercise](https://0xbonson.github.io/one-open-showing/app/index.html#seattle), change the ride home to 9:30 PM. All seven options still fit the weekly rule. None fits the guest.

## Run and check

Open Start-here.html locally. The planner needs no build step or account. Run `node app/tests/engine.cjs` to check 30,240 minute positions and 3,072 synthetic drafts. See the [test instructions and architecture](app/README.md), [private service setup](app/Service.md) and [pilot proposal](app/Pilot.md).

The public demo runs entirely in the browser with example data. The optional private service was tested locally. The tool models part of Washington’s [John Waldo Act](https://app.leg.wa.gov/RCW/default.aspx?cite=49.60.540), effective January 1, 2026. Staff must verify eligibility and exceptions. No field trial or legal certification has taken place.

The [evidence and credits](app/SOURCES.md) distinguish public Seattle showtimes from simulated choices and document earlier project work, substantial OpenAI Codex assistance, font licenses and original media.
