# Running the audience desk

[Open the demo](community.html) in a recent Chrome browser. File mode runs in one tab with twelve invented replies. Reload to reset. Save a JSON week from the weekly planner and use Load planner file to start a separate comparison with no replies. Save for planner returns the selected week. Reopen it through Edit schedule, Open saved file and Use schedule. Times, fixed flags and the Seattle practice warning travel with the file. It contains no guest data.

## The comparison contract

The desk accepts a valid weekly draft that either passes or can be repaired with one new caption label. Review boundary times or two-label repairs in the planner first. A move uses the same removal as the planner suggestion. Its paired addition keeps the old label. Both use the same proposed new start. A week already passing offers retention and optional additions. The list does not search every multi-label rewrite.

Every response is matched against full screenings inside the guest’s window. One match is enough. If the departure is the next morning, a film starting after midnight can also match through 8 AM within the loaded week. An early arrival and late departure use local minutes. The operator sees totals for kept, gained, lost and still unmatched responses. The seat diagram approximates shares above 48 replies. The text is exact. The initial selection maximizes matches among additions and uses the earliest tie. Where a move is available it shows that move first for comparison. Nothing is applied automatically.

## Local developer tools

From the app directory use Node.js 24 or newer. No package installation is needed for the service or command line tools. The demo and these tests use synthetic data only.

    node compare.cjs
    node compare.cjs week.json replies.json
    node compare.cjs week.json replies.json add-10 > review.json

The first command uses the Seattle example. For your own files use an id returned by the preceding comparison. Row indexes are zero based in the original file. The CSV export contains aggregate results for each proposal and the unmatched counts by barrier. A replies file is an array of up to 500 objects. Use one object per response.

    [{"day":3,"arrival":1080,"leave":1320,"barrier":0}]

Day is a zero-based offset from the first date of this release week. Arrival ranges from zero through 1439 and departure must be later, up to 1920. Barrier codes in order from zero are ride home, work hours, care duties and other or prefer not to say. No extra fields are allowed.

## Private service prototype

Run these commands in a private terminal. DATABASE should point to a writable file outside the app folder. Keep the same setting in each process. The default audience.sqlite is suitable for a temporary extracted copy only.

    node service.cjs create
    node service.cjs serve

Create prints separate private staff and guest links for one round. Keep them out of screenshots, messages, logs and repositories. Use separate tabs. The default uses Seattle times and no replies. Create another isolated round with node service.cjs create week.json. The local server binds to loopback on port 8787 by default. File mode is separate. Only use a dedicated origin for the service.

The guest submits a window. Staff refresh totals, compare proposals and close the round once. Guests can then check Notice. Closing exposes the chosen draft times only to that round’s link holders. It does not publish them on the web or change ticket inventory. The operator must review official listings separately.

## HTTP interface

Use Authorization with the Bearer scheme and the private key from the appropriate link fragment. Send POST bodies as JSON. Never put keys in a query string. The browser does not include a URL fragment in HTTP requests. Anyone with the complete link has its role. The database stores key digests. Private records are not encrypted by the app.

- GET /v1/week returns the round. Guest access exposes basic screening times and any closed decision. Staff access returns the comparison with aggregate counts and proposal ids. Neither response includes individual ballots.
- POST /v1/responses accepts one response object using the guest key. An accepted response returns counted true. Never retry blindly. There is no unique voter identity.
- POST /v1/decision accepts an id from choices and the total seen by staff. An example body is {"id":"add-10","total":12}. A changed count or closed round returns 409. Refresh before choosing again. The server recalculates the proposal and verifies the fixed labels. The staff view locks the chosen option after closing so its export stays consistent with the notice.
- DELETE /v1/week with the staff key permanently removes the round from the active database. Use only on a round you intend to remove. Manage disk backups separately. Do not delete required theater records.

    Browser or CLI
          ↓
    Validated week and time windows
          ↓
    Timing engine → allowed labels → response comparison
          ↓
    Staff choice → review JSON and limited guest notice

## Mobile and cloud boundary

The service includes a mobile web app manifest, local icons and a service worker. Visit community.html on loopback or HTTPS and use the browser install option where available. Only static files are cached. The installed start page opens the offline simulation. Private rounds need the original link and service connectivity. No guest data is queued offline. This is a progressive web app, with no native app store package.

A Dockerfile is supplied for a single instance with a persistent local disk. It has not been built or deployed. A private cloud host would need a writable volume at /data for the node user, HTTPS, an origin set with ORIGIN, and PORT if the platform supplies a different port. Run create in a private terminal attached to that same volume. Do not route its output to shared build logs. Keep one writable SQLite instance on a local filesystem. Ephemeral storage and independent replicas are unsuitable.

This prototype has no payment processing, user accounts, identity verification, link recovery, abuse throttling or automatic retention job. Before collecting real input add staff sign-in, revocable access, rate limits, encrypted storage, privacy review, disclosure controls for small groups and a deletion workflow. The prototype is for controlled testing only.

## Verify

Run node tests/community.cjs with Chrome and Playwright installed. It compares fourteen proposals with an independent count, checks four browser widths, returns the saved choice to the planner and exercises two isolated rounds on a temporary loopback port. It also checks permissions, stale choices, the offline shell, deletion and reopening the local database. Temporary test records are removed.
