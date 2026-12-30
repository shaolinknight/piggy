# Piggy — project instructions for Claude Code

Piggy is a personal budgeting app used daily on one iPhone (installed with Add to Home Screen) and a Mac. It's a PWA: the data lives in the owner's Google Sheet and is reached through a Google Apps Script web app. Since 2.60 a small Cloudflare Worker sends reminders (Web Push); it never holds budget data. The goal now is to make it feel like a native iPhone app at $0, so speed and feel come before new features.

Read this whole file before you start any task.

## How the app is built

Confirm these against the repo the first time you open it, and update this section if anything differs.

(Checked in Phase 0 and refreshed at 2.54. The original notes described a `site/` folder, which doesn't exist, and a root `Code.gs`: that is the script's name in the owner's Google Sheet, and the repo's copy of it is `public/script.txt`.)

- **`worker/index.js`** (2.60) is the reminder Worker: `wrangler.jsonc` sends only `/api/*` to it (`run_worker_first`), everything else is served from `./public` as static assets. One SQLite Durable Object (`PushHub`, binding `PUSH`, also declared under `previews` so each preview gets its own) keeps each device's push subscription, a token, and its reminder list, and sets an alarm for the next one. It makes its own VAPID key on first use. Pushes are encrypted (RFC 8291) and signed (VAPID) with Web Crypto: no dependencies. Endpoints: `GET /api/push/key`, `POST /api/push/register|schedule|test|unregister`. It must never receive sheet data, the URL or the passcode. Test it with `cd tests && npm run test:worker` (runs `npx wrangler dev`).
- **`public/`** is what Cloudflare deploys: `wrangler.jsonc` serves `./public` as static assets. Production deploys from `main`; previews deploy from branches. Files belong **in `public/`**: v2.48 was once uploaded to the repo root by mistake, so it never deployed. Its contents:
  - **`public/index.html`** is the whole app. It's one file (~986 KB, ~12,900 lines; search for names, line numbers move every release):
    - CSS in one `<style>` (~140 KB);
    - JS in one inline `<script>` (~830 KB);
    - icons as base64 (~12 KB): the apple-touch-icon and favicon are inline `data:` PNGs.

    It's plain ES5 (`var`, `function`, no modules, no framework, no build step). `var VERSION = '2.87'` sits near the top of the script. The whole script is wrapped in `(function () { 'use strict'; … boot(); })();`, so `VERSION`, `S`, `checkUpdate` and the rest are **not** globals. Reach them through `window.__runway`.
  - **`public/sw.js`** is the service worker. `var CACHE = 'piggy-shell-NN'` must go up by one every release.
    - The app page is served cache-first and a fresh copy is fetched in the background.
    - When the page text changes, the worker posts `{type:'updated'}`. The app reloads itself if it was opened in the last 15 seconds; otherwise it shows a "Reload" toast. The app also asks for the page every 30 minutes while it's open, and when you come back to it.
    - Calls to `script.google(usercontent).com` and `script.txt` are never cached.
    - The two default fonts in `public/fonts/` are precached and never refreshed (`public/_headers` marks them immutable). A font change needs a new file name.
  - **`public/scenes/`** (2.55): the background pictures, 3D renders since 2.85: `<scene>-day.webp`, `-night.webp`, `-day-s`/`-night-s` (tiles) and `-map.webp` (red = how near, green = water, blue = which light; lossless, it's data). One loads only when picked (`S.cfg.bg`), and the service worker keeps it after its first load. `SCENES` in `index.html` holds each one's day and night sky; `sceneBg()` builds the background (set as `--sc` on `<html>`), and the day or night version follows Light / dark. `glassOn()` decides frosted glass (`S.cfg.glass`). With a picture on, `applyTheme()` uses `scenePal(bg)` instead of `S.cfg.pal`, which stays saved for when a colour is picked again (2.67): `GLASS_PAL` (neutral, blue accent), tinted per season by `SEASON_PAL` (2.68). Glass cards are `--p1` at `--ga` with a top rim (`--grim`); an outer shadow on every card made scrolling heavier. The usual contrast check can't see through glass: measure text over the picture from Chromium screenshot pixels.
    - **Frosted glass and fades don't mix:** an ancestor with opacity below 1 turns `backdrop-filter` off until it's back to 1, so the picture shows sharp and then frosts over. With glass on, `#view`, `.ppane` and `.mgrp` are pinned to `opacity:1 !important` (it outranks animations) and tab switches skip the View Transition. Don't fade anything that holds glass cards.
    - Headless WebKit doesn't draw `backdrop-filter`, so check glass in Chromium screenshots (`tests/perf/glass.js` measures its scroll cost).
    - **The moving picture (2.85):** `livEngine(canvas)` is the WebGL 2 drawing (shaders `LIV_*`, no libraries; it only draws what `E.st` says), and `LIV` with `livSync` / `livStart` / `livStop` / `livGo` / `livFrame` decides what that is: springs in `LIV.s`, 30 frames a second when left alone and 60 while touched, nothing while hidden. `livPace()` lowers the detail on a slow phone, but not for Low Power Mode, which caps every app at 30. The pictures are 1200×2600 so an iPhone's 3x screen never stretches them. `applyTheme()` calls `livSync()`. The still `--sc` picture is always underneath, and is all there is when `livWanted()` is false (Reduce Motion, `S.cfg.live === 'off'`, no WebGL 2). It starts only after the splash, compiles without blocking, and starts again on `visibilitychange` if iOS took the graphics memory (`LIV.lost`).
    - `#vista` (phones) is the window above the cards, off unless `S.cfg.vista` is `small` or `big` (the owner found it in the way): `vistaSync()`; its swipe changes `S.cfg.bg` and it sits outside `#view` so the month swipe never sees it. `S.cfg.live`, `S.cfg.wx` (weather) and `S.cfg.vista` (big / small / off) are this device only. `livLight()` ties the lit windows to the savings goals (`goalShare()`); `addTx` calls `livWave()` for a savings entry.
    - The wash that keeps words readable (`--wash`) is on `#view::before`, so it scrolls with the page. Words straight on the picture need a plate (`.mhead`, `.ovhead`).
    - Tests get the still picture (`__noLive` in `boot.js`); pass `flags: { __noLive: false }` for the moving one (`tests/specs/living.spec.js`), and `__livKeep` to screenshot it.
  - **`public/launch/`** (2.72): plain-colour `apple-touch-startup-image` PNGs (coastline light/dark bg), one per iPhone size, linked in `<head>`. Then `#splash` (in `<body>`, filled and removed by `splashGo()` in `boot()`) plays the coin drop (2.78): a screen in the season's colour (`splashSeason(new Date())`, `SP_LOOK`; from the date, never from the picked background), drifting snow/petals/leaves/glints, the piggy (`splashPigSvg`: the icon's pig, tidied in 2.79 with the ear on the head, a pink snout front and the slot on the back, plus a season accessory; since 2.80 `ICONS.piggy`, the inline apple-touch/favicon PNGs and `icon-192.png`/`icon-512.png` have the same fixed pig. The PNGs are drawn from `ICONS.piggy` with the gold colours (`#16233f`, `#f4ead2`, `#d9a62e`) in Chromium, so rebuild all four together if the pig changes) walks in, a coin drops into its slot, squash, sparkles, name, and a circle (`.spreveal`, scaled from the slot) shows the app. Only transform and opacity move; the CSS delays and `SP_MS` (when the reveal ends) must stay in step. The first open of a day is `full` (~2.1 s), later ones `quick` (~1 s), Reduce Motion is `red`; `S.cfg.splash` is `day` (default) / `always` / `off`, and the day last played is `localStorage['piggy.splashDay']`. Skipped on a same-session reload (`sessionStorage` `piggy.opened`), with Quick add, and in tests (`__noSplash`, set by `tests/support/boot.js`; `__splashHold` keeps it up so a test can pause and seek the animations). A tap on it finishes it. `enterCards()` (launch and tab change) staggers the first 10 top-level `.card`s via `#view.enter` / `--ci`; sticky panels are skipped.
  - **`public/manifest.webmanifest`**: `display: standalone`, theme colour, icons (`icon-192.png`, `icon-512.png`).
  - **`public/script.txt`** **is** the Apps Script backend (script `VERSION = 25`). In the owner's Apps Script project it's called `Code.gs`, and that's the copy that runs: he updates it by pasting this file in. "`Code.gs`" below means this script; edit it here. The app links to it so people can paste it into their sheet. It must always ship with `var PASSCODE = 'CHANGE-ME';`. Never commit a real passcode, sheet URL or deployment ID.
- **`SETUP.md`** (at the root, not in `public/`) tells the owner how to update the sheet script safely and lists "What's new" for each release.
- **`tests/`** holds the Playwright behaviour tests and the perf baseline. It's not deployed; see `tests/README.md`.

### Data flow (read this before touching loading or sync)

1. **Opening the app:** `boot()` reads `STORE.get('runway.v1')`. That's localStorage, or `window.storage` when present. It parses the whole state object `S`, runs `migrate()`, calls `render()` straight away from the saved copy, then calls `sync()`. So the first paint already comes from the cache; nothing waits on the network.
2. **`sync()`**:
   - It sends `S.outbox` one operation at a time through `api()` (a POST with a JSON body, sent as text/plain to avoid a CORS preflight). Each operation carries an `oid` so the script can skip a change it already made.
   - Then it calls `api({action:'pull'})`: a GET with `?action=pull&pass=…` plus what `pullAsk()` adds, or, when `S.scriptV >= 23`, a POST with the same fields in the body (keeps the passcode out of URLs and Google's logs). The pull's timeout is 45 s; other requests 25 s, or 120 s for heavy actions.
   - If the pull text matches the last one (`pullSig`), nothing is re-applied or redrawn.
3. **`pull_()` in `script.txt`** returns all yearly logs (2022 to now), the yearly grids, the "app budget" tab, trips, recurring bills, "app settings" (prefs JSON) and goals. A full read takes ~5–9 s in the script and 9–16 s round trip on the owner's iPhone. Since v20–v22 it avoids most of that:
   - **v20/v21 `since`:** the client sends the last `stamp`; if nothing changed (and the watcher trigger is installed, via the one-time `piggySetup`), the answer is just `{same:true}` (1.3–3.3 s round trip).
   - **v22 cache:** unchanged tabs come from `CacheService` (6 h), keyed by per-tab stamps; app saves bump only the tabs they touch, hand edits in the sheet bump everything. `fresh=1` (a refresh you ask for, and once a day) bypasses the cache.
   - **v23 safety:** the list of finished `oid`s (`piggy.ops`, one Script Property, 9 KB limit) keeps the last 150 (`OPS_KEEP`), and failing to store it never fails the change. After 20 wrong passcodes in 10 minutes every request gets `locked` (CacheService counter `piggy.bad`).
   - The client sends `since` only when `S.scriptV >= 20` and `fresh` only when `>= 22`. `forgetPull()` clears the stamps on connect, disconnect, `startLocal` and import.
4. **Changes show instantly already:** `addTx`/edit/delete change `S` and re-render at once, push an operation into `S.outbox`, then call `flushSoon()`.
   - Failures that can never succeed (`NEVER_OK`: `not_found`, `bad_entry`, `bad_prefs`, `bad_year`, `bad_request`, `no_budget_tabs`, … plus `validation` and `unknown_action`) are dropped with a toast, so they never block what's queued behind them. The pull that follows then puts the sheet's copy back on screen; that is the only "rollback".
   - Anything else (offline, timeouts, passing Google errors, and a wrong passcode on purpose) stays at the head of the outbox and retries on every sync.
5. **Prefs** sync field by field (`prefsObj`, `prefsChanged`, the `chg` list, `keepUnchanged_` on the server). Lists such as bills and categories are merged by union on the client. Trip colours (2.71) are `S.tripCol` (lower-case trip name → a `TRIP_COLORS` key), synced as prefs `tc`; `tripStyle(name)` sets `--tc`. Trips made from the entry form queue in `UI.tripSetup` and open `tripedit` with `setup:true` after the save (`tripSetupNext()`). Spread purchases (pay over N months) post each payment with a fixed `oid` `sp-<id>-<i>`. Changing one goes through its **Payment plan** popup (`openSpPlan(id)`, sheet kind `spplan`, state `UI.spPlan`, 2.63): `spPlan()` works out the schedule (this month's payment can be changed, `E.cur`), `spsave` rewrites the posted payments and replaces the schedule in `S.spreads`.
6. **Split bills (2.65):** a split keeps `$<owed> owed by <n>` at the end of the note (`oweInfo`, hidden by `oweBase`), and `ow` holds what's been paid back so far, so `share(t) = a − ow` (and the sheet's "amount − owed back") counts the total until people pay back. `pb` is the latest payback's date. Entries without the note tail keep the old meaning (`ow` = owed, counted out from the start; `pb` = all paid back). Use `owLeft`, `owBackN`, `owStatus`, `owTracked`; never read `t.ow` as "what's owed" directly.
7. **Saving locally (2.56):** `STORE.set` reports failures to `saveFailed()` (toast once, `flushSoon()`, sync label "Can't save on this phone") and successes to `saveOk()`. A saved copy that won't parse is kept as `runway.v1.damaged` before anything is saved over it. Exports leave out `cfg.url`/`cfg.pass`; import keeps the current connection when the file has none, takes an `arm()` second tap, and has Undo. `newDay()` catches `NOW` up with the clock (at midnight, and when a new entry form opens).
8. **Seeing problems (2.57):** `logErr()` keeps the last 30 problems in `S.errlog` (this device only; not in `PREF_KEYS`). Sync status lists them, shows "Waiting since" (`opAt()` reads the time out of an op's `oid`), and has Copy details (`copyDetails()`; no url or passcode). On a phone, stuck changes show as `#stuckbar` under the header (the header itself stays a dot so the month's name isn't squeezed); `staleNudge()` speaks up once per opening when a change has waited over a day. `monthStats()` and `budgetTotals()` round their sums to the cent (`cents()`).
9. **Reminders (2.60):** `S.push` (this device only; not synced, not exported) holds the Worker's id/token and the choices (`bills`, `month`, `week`). `pushItems()` lists bills due in the next 45 days (not paid, skipped or autopay), the next two 1sts and the next six Sundays (weekly check-in), at 9 am local; `pushSchedule()` sends the list when its hash changes, and `save()` calls `pushSoon()` so it follows any change. `sw.js` shows a push and opens the app on tap.
10. **Savings hub (2.73):** Plan's fourth section is labelled **Savings** but its key is still `goals` (`UI.psec`). `savingsData()` (cached as `CACHE.sv`) walks every month: entries in a `save`-group category count in, `fromSaveBy` (paid with savings) counts out; `savingsHubHtml()` and `savingsAccountsHtml()` draw it above the goals. 2.75 / script v24: `readGrid_` also returns `bal: [[account, current[12], used[12]]]` from the savings section at the foot of each year tab (`GRID_BAL`: "savings amounts" / "savings account balance"; under each month the amount, beside it what was used). `sheetBalances()` takes each account's latest amount up to this month; an account's balance is that plus what was logged after it (the owner's rule: the sheet is the truth, plus anything logged since). Accounts only in an older year's section with nothing logged since drop off (renamed funds). Without `bal` it's contributions only, with a hint to update the script. Goals still count contributions (not balances).
11. **What-if builder (2.77):** Plan's `whatif` step opens on `wiState().mode === 'build'`; the old `avg` and `inc` modes are tabs beside it. The scenario is `S.plan.wi.sc` (this phone only, not synced): `{ rev, ramp, items[], tax (starts at 25), payN, want, seq }`; items are `out` (monthly or yearly cost), `once` (start-up), `pct` (a share of what comes in) and `cat` (spend less or more on a budget category, capped at what's budgeted). The page is five steps, each a card with a dynamic container that `wiRefresh()` updates as you type (`#wi_bar`, `#wi_cost`, `#wi_pl`, `#wi_bud`, `#wi_be`, `#wi_year`) so inputs keep their focus; structure changes call `render()`. `wiCalc()` is all the maths: at full sales R, profit = R − R·v − F, keep = profit − tax; the plan's unplanned money = `planTotals` income − spending − savings, plus keep, plus the cut/extra amounts K; `salesFor(W)` runs it backwards (break-even W=0, pay-back W=once/N, a goal, keeping the plan whole W=−K); `cum[]` is 60 months of kept-so-far from −once for the payback chart (the business only, K excluded). Every number on screen is shown with the sum it comes from; keep it that way. It never writes to the plan or the sheet.
12. **A first load with a sheet but no data yet** shows `skeletonHtml()` (see `firstLoad()`).
13. **Quiet look (2.81):** `S.cfg.look` is `'quiet'` or absent (= Standard); it is this phone only (not in `PREF_KEYS`, so not synced). `applyTheme()` sets `html[data-look=quiet]`, and one CSS block near the end of the style (`html[data-look=quiet] …`) does everything: sentence-case labels, plain hero card, one accent colour for bars (the group colours stay as 8px dots), text-tab `.seg`, a thin today line, the phone's group cards merged into one list, grey chart bars with the tapped one in the accent, and a solid blurred background on the sticky Plan tabs (`.psegs`; over a picture it's a floating glass bar instead that gets `.stuck` from `stuckTabs()` at the top, 2.86; a `.seg` with no pill has nothing behind it, so any new sticky `.seg` needs one). It sits on top of every palette, city and season, so check a change there in more than one colour. `PALETTES.paper` (Paper & ink) is the neutral palette it was designed with. `tests/specs/quiet.spec.js` checks contrast in it.
14. **Security (2.83).** `tests/specs/security.spec.js` fills every text the app can be given with hostile markup and opens every tab and popup; add a new data field or popup to it.
    - **The page's CSP** (a `<meta>` in `index.html`) allows only the one inline script, by its SHA-256. **After any change to the script run `cd tests && npm run csp`, or the app is blank.** `tests/static/csp.test.js` checks it, and the test server re-does it for pages a test changes. A new host, image source or `<script>` must be added there. No inline `on…=` handlers.
    - `public/_headers` sends `frame-ancestors 'none'`, `nosniff` and the like; `sw.js` keeps them on the stored page (`pageHeaders`).
    - A backup never changes the sheet connection (`importData`, `okSheetUrl`). Numbers that go on the page unescaped are made numbers in `migrate()`.
    - The Worker's register endpoint is open to anyone: keys are checked (`goodKeys`), sign-ups limited per visitor in memory (`allow`; no addresses stored), a device no push has reached (`proven: false`) makes way when full, one device's failure never stops the alarm, and errors are named only from `SAYS`.
    - Script v25: free text written to a cell goes through `txt_()` (no formulas). `makePass()` is 16 random characters; `weakPass()` shows the hint in Settings.
15. **Bills follow the budget (2.87).** `S.budget` (what a month plans) and `S.recur` (what's asked about, with due dates) are separate lists. `billDates()` leaves out dates `billOff()` says the budget dropped (only if the category was budgeted as a bill before), `billAmt(b, d)` is what a bill costs on a date (never show `b.a` for a due date), and `billsUndated()` finds bills in the budget that aren't in `S.recur`. The script's email alerts still read the "recurring" tab only, so `settleBills()` writes the new amount to the bill once the month has come and nothing older is unpaid. `billVsBudget()` is the "budget says" note on the bills list. `tests/specs/bills-budget.spec.js`; `tests/static/unused.test.js` (part of `npm test`) also fails on `money(b.a` for a bill, and on functions, handlers and styles nothing uses: delete the old code when you replace something.

## Rules

- **Don't break the sheet connection.** The request and response shapes between `index.html` and `Code.gs` are a contract with a deployed script.
  - Any change to `Code.gs` only takes effect after the owner pastes it into Apps Script and deploys a new version by hand.
  - So client changes must keep working with older deployed scripts, back to v19 (the repo's is v25). New server features must be optional, and the client must check `S.scriptV` before using them.
  - Ask before changing `Code.gs`.
- **Ask before anything risky or hard to undo**, for example:
  - changing how or where data is stored (localStorage → IndexedDB, a new key, a new state shape);
  - migrating saved data;
  - removing or renaming a feature or setting;
  - changing the sync protocol or the service worker's update strategy;
  - adding a build step or any dependency.
- **Free only.** No paid services, APIs or tools.
- **No secrets.** Never commit the sheet URL, passcode or Apps Script deployment ID; never print them in logs or screenshots either. For real-sheet measurements, read them from environment variables that aren't committed.
- **Never suggest connecting a bank.** The owner doesn't want it.
- **One branch per phase. Small commits,** one logical change each, with clear messages. Don't merge until the owner says it feels right on his iPhone.

## Owner decisions (standing; don't re-ask)

- **iPhone:** iOS 26, used from the Home Screen. Mac for the computer layout.
- **Sheet script changes are OK** when a feature needs them. Still ask first, keep the client working with older scripts (gate on `S.scriptV`), and give the owner the steps to paste and deploy. He updates it by hand (see `SETUP.md`).
- **Self-hosted fonts: yes** (done in 2.49).
- **On hold, don't do or re-propose:** a build or minify step, and moving storage to IndexedDB.
- **Haptics stay switchable off** (Settings → This phone → Haptics, per device). Any new haptic goes through `haptic()` so the switch covers it.
- **Computer layout must fit any laptop window**, short or narrow included: nothing cut off, buttons in view without hunting for a hidden scrollbar, pinned bars that don't shift, and nothing behind a panel moving when it opens (`tests/specs/desktop.spec.js`; the `@chromium` test runs in Chromium with real scrollbars).
- **Merging:** the owner says "merge" after trying the Cloudflare preview; only then fast-forward `main` and push.

## Code style (match what's there)

- **Plain ES5 in the single file:** `var`, function declarations, string-built HTML with `esc()` for anything user-supplied.
  - Clicks route through one delegated handler on `data-act` / `data-v`. Since 2.61 it asks nine area functions in turn (`CLICKS`: `clickNav`, `clickMonth`, `clickPlan`, `clickApp`, `clickActivity`, `clickForm`, `clickTrends`, `clickTrips`, `clickSettings`); each has a `switch (act)` whose `default:` returns false. Put a new action's `case` in the area it belongs to. `tests/static/actions.test.js` checks every `data-act` has a `case`.
  - State is `S`, saved with `save()`. View state is `UI`; `render()` redraws the current tab.
  - Sheets (bottom popups) use `openSheet(kind, arg)`, `renderSheet()`, `closeSheet()` and `sheetBack()`.
  - Use `$(id)` for `getElementById`.
- **Comments explain why,** in plain words, as the existing ones do. Write no commented-out code and leave no debug logging behind.
- **Small, focused helpers.** Before writing a new one, check that one doesn't already exist. Many do: `money`, `r2`, `parseAmt`, `fadeIn`, `viewIn`, `slideView`, `glideTop`, `toast(msg, undo)`, `arm()` (two-step confirm), `haptic()`, `isPhone`/`isWide`/`isMouse`, `REDUCED`.
- **Charts** (`barChart(id, cols)`): a chart's starting bar goes through `selFirst(id, def, ctx)`, never `UI.sel[id] = …` on every render (that overwrote the bar you tapped, 2.62). A tap on a chart in a popup redraws the popup.
- **Motion:**
  - Animate only `transform` and `opacity`.
  - Something leaving from inside a card (a row checked off or deleted) fades and settles in place (`leaveThen`), it doesn't slide sideways past the card's edge.
  - One exception (2.84): the computer's refresh icon also blurs while it turns into a tick. Don't add blur to anything on the phone.
  - Buttons dip when pressed (`.pressed`, `--press`); rows (`.tx`, `.crow`, `.scrow`, `.mghead`) don't shrink, they light up with a wash of the text colour (2.86). `.crow`'s is a rounded `::before` reaching 10px past the words, so don't use that pseudo-element for something else.
  - A popup opened from a row grows out of it: `growSheetFrom(row, light)`; `light` (entries) is transform and opacity only. Measure where a popup *settles*, not where it is as it starts sliding (that bug put the start above the screen until 2.84). Dragging past an edge goes through `rubber(d, room)`. `landed()` beats the sync dot when the sheet took your changes. `tests/specs/touch.spec.js`.
  - Use the easing constants `EASE_OUT = cubic-bezier(.2,.8,.2,1)` and `EASE_IOS = cubic-bezier(.32,.72,0,1)`.
  - No CSS `linear()` spring easing; it janks on iOS Safari.
  - Everything respects `prefers-reduced-motion`: the `REDUCED` flag (it updates live) plus the `@media (prefers-reduced-motion: reduce)` block, which swaps movement for fades rather than removing feedback.
- **Inputs are at least 16px,** or iOS zooms in. Tap targets are at least 44px: a small control keeps its look and gets an invisible 44px `::after` (the shared rule near `.ttl .tnav::after`; add new small controls there).
- **Text contrast is at least 4.5:1** in every palette, light and dark (2.59). `tests/specs/clarity.spec.js` measures every text on every tab with `tests/support/contrast.js`; a new colour or tint must pass it. Colours mean one thing each: red = over or late, amber = needs attention, green = done or under.
- **On/off settings** use `togHtml()` (a row with a switch, `role="switch"`, 2.61). Settings' "Everyday" group is Reminders (with email alerts inside) and This phone (with Quick add); recurring bills live in Plan → Bills only.
- **Segmented controls** (`.seg`) are `role="group"` with `aria-pressed` on each button; only real tabs use `role="tablist"`/`role="tab"`. Exit words: **Done**, or **Cancel** for a popup holding something you might not keep.
- **Destructive actions** get two-step confirms (`arm`) and an Undo toast.
- **User-facing words are plain and friendly,** with no jargon. Every release:
  - adds an entry at the top of `NEWS` in `index.html` (the "What's new" popup after an update);
  - bumps `VERSION`;
  - bumps `CACHE` in `sw.js`;
  - adds "What's new in X.YY" to `SETUP.md`, listing which files changed (create `SETUP.md` the first time).

## iPhone lessons already paid for

These all shipped as bugs before. Don't reintroduce them.

- **Desktop browsers don't behave like iOS here.** Desktop Chromium has `navigator.vibrate`, focuses buttons when you click them, and never shows an on-screen keyboard. iPhone Safari differs on all three:
  - **Taps take focus away.** Tapping a button removes focus from the input you were in (it blurs). Never treat "focus went nowhere" as "the user left".
  - **Haptics need a workaround.** `haptic()` clicks a hidden `<input type="checkbox" switch>` (iOS 18+). That synthetic click and its focus events are swallowed at the `window` capture phase (`HAPT_BUSY`, `#hapt`). Keep it that way, or every capture-phase click handler will see phantom taps.
  - **Focusing an input scrolls the page.** iOS scrolls the page to "help" whenever an input gets focus. The sheet and the bottom search therefore focus inputs themselves on `touchend` with `focus({preventScroll:true})` (see `TAPF`).
- **The keyboard is a visual-viewport problem.** Sheets fit above it using `visualViewport` (`fitSheet`, `FULLH`). Measure the full height when the keyboard is down, never while it's moving. When the keyboard goes down, the sheet takes its full height back even if a box is still focused, once it has stayed down (`fitSheet(ensure, settled)`, 2.66; `tests/specs/keyboard.spec.js` fakes the keyboard).
- **Every popup can be dismissed** by a pull down and by a button at its top (the category picker had neither on a phone until 2.64). An entry is never saved without a category (`submitForm` checks; the field gets `.need`).
- **One form at a time.** Two `#txform` / `#f_a` elements in the DOM made new entries silently save nothing. Ids must stay unique.
- **Editing on a phone is a popup (2.58).** Below the wide layout, tapping an entry opens `openSheet('edit', id)` (`editSheet()`, `leaveEditSheet()` goes back to a parent popup); `UI.edit` and the inline form are only the computer's panel now. The toast sits at the bottom on phones unless a popup is open (`body.locked`).
- **Ghost taps.** If something moves out from under a finger between `pointerdown` and `click`, the click lands on whatever is underneath. Guard against it, as the keypad does with `PAD_DOWN`. A popup still sliding into place does this too (Settings → Appearance opened Categories): `SLIDE_DOWN` sends the click to what was pressed when `#sheet` moved more than 8px in between (2.69).
- **Don't break position: sticky.** `html, body, #app` use `overflow-x: clip` (under `@supports`). `overflow-x: hidden` there breaks every sticky element.
- **Don't break offscreen rows.** Activity lists use `content-visibility: auto`. Anything that measures or scrolls to a row must make its list visible first (see `txEl`).

## Testing and verifying

- **The test suite lives in `tests/`** (Phase 0). It uses Playwright with a mock of the Apps Script web app, so no real sheet is needed.
  - Run it with `cd tests && npm install && npx playwright test`; run the perf baseline with `npm run perf` (it writes `tests/perf/baseline.json`).
  - Every phase must keep `tests/specs/` passing.
  - With the service worker on, WebKit sends page requests past Playwright's routing. Behaviour tests therefore block the worker; SW tests use `mock.listen()`.
  - The mock sheet's prefs set `hu` to the current month so the "Welcome to <month>" heads-up doesn't cover the screen.
- **Test in WebKit first** (`npx playwright install webkit`), at iPhone sizes (375×667, 390×844, 402×874), with `hasTouch` and `isMobile`, in light and dark, with reduced motion, and with the Extra-large text setting. Add Chromium only for Lighthouse and CPU-throttled timings.
- **Hooks the app already has for tests:**
  - init flags that silence first-run popups: `window.__noWelcome`, `__noTour`, `__noBillPrompt`, `__noNews`, `__noPad` / `__forcePad`;
  - `window.__runway`, which exposes `S`, `UI`, `save`, `render`, `closeSheet` and a few internals.

  Freeze the date with Playwright's clock (the app's month logic depends on it).
- **Every UI change** needs screenshots before and after, no console errors, and no sideways scroll at 375px.
- **Never claim something works without having run it.** WebKit in Playwright isn't an iPhone. It can't show the real keyboard, haptics, Add to Home Screen standalone mode, or ProMotion smoothness. Say plainly which checks need the owner's phone.

## Releasing a phase

1. Re-run the baseline measurements (`tests/perf/`) and put before/after numbers in the summary.
2. Read your own full diff as a skeptical reviewer: bugs, dead code, duplicated logic, leftover debug code, scope creep. Fix what you find, then re-run everything.
3. Bump `VERSION`, `NEWS`, `CACHE` and `SETUP.md`. Run `cd tests && npm run csp` last, after the final edit to `index.html`. Push the branch and get the Cloudflare preview URL.
4. Stop. Give the owner:
   - a short summary;
   - the numbers;
   - what you verified and how;
   - a checklist of what to try on his iPhone with the preview link.

   Merge only after he confirms.
