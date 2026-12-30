# Piggy setup notes

Piggy is the app in `public/` (deployed by Cloudflare). Your data lives in your Google Sheet, which Piggy reaches through the script in `public/script.txt` (pasted into the sheet's Apps Script editor).

## Updating the sheet script (keeps your passcode and web app URL)

1. Open your sheet → **Extensions → Apps Script**.
2. Find the line `var PASSCODE = '…';` and copy your passcode somewhere safe.
3. Open `script.txt` from Piggy's site (for example `https://<your Piggy address>/script.txt`), select all, copy.
4. In the Apps Script editor, select everything, paste over it, and put your passcode back into the `var PASSCODE = '…';` line. Press **Save**.
5. **Deploy → Manage deployments** → the pencil icon → **Version: New version** → **Deploy**. If Google asks to review permissions, allow them.

6. **Once, the first time you update to script 21 or later:** at the top of the Apps Script editor, pick **piggySetup** in the function list (next to **Run**), press **Run**, and allow what Google asks. The log should say "All set". This lets the script notice edits you make by hand in the sheet, so Piggy can skip re-reading it when nothing changed. Without it, everything still works; Piggy just reads the whole sheet each time.

The web app URL doesn't change, so there's nothing to change in Piggy.

Don't use Settings → "Copy the script" for this: that button is for setting up a new sheet and puts a new passcode in the script.

## Keeping Piggy safe

- **What guards your sheet** is its web app URL (long and random) together with the passcode. Anyone with both can read and change it, so don't share them, and don't put either in a screenshot.
- **Changing the passcode:** in the Apps Script editor change the `var PASSCODE = '…';` line, **Save**, then **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. Then in Piggy, on each device: Settings → Google Sheet, paste it, **Save & sync**.
- **If the URL ever gets out:** Deploy → Manage deployments → **Archive** the old deployment, make a new one, and connect Piggy to the new URL.
- Your Google, GitHub and Cloudflare accounts can each change Piggy or read your data, so turn on 2-step sign-in for all three.

## What's new in 2.87

- **Bills follow your budget.** The month's budget and the check-off list were two separate lists, so a change to an upcoming month's budget never reached the check-off list. Now a changed amount is used from that month on, and a bill taken out of the budget is no longer asked about, reminded about or logged by autopay. An amount you set on the bill itself stays. A bill in a category that was never budgeted as a bill (say, a yearly fee) is still asked about.
- **New bills show up.** A bill in the budget with no due date appears in the check-off popup, with **Paid**, **Set due date** and **Not yet**.
- **The bill catches up by itself.** When the month of a budget change arrives (and nothing older is still unpaid), the amount on the "recurring" tab is updated too, so the sheet and its email alerts agree with the budget.
- **Bills that disagree say so.** The bills list adds "budget says $X" when a bill and its budget don't match.
- **Smaller fixes.** Renaming a bill keeps what was paid and skipped; adding several bills to the budget at once asks for each one's due date; the category popup shows the right amount.
- **Tidied up.** About 17 KB of code and styles nothing used any more is gone. `npm test` now fails if unused code, or a bill's old amount, comes back.
- **Bills due today** no longer have an extra box around them in the check-off popup.
- **Known limit:** the optional email alerts are sent by the sheet's script, which reads the "recurring" tab only. An alert sent before the month starts still has the old amount, and a new bill needs a due date first. Files changed: `public/index.html`, `public/sw.js`. The script didn't change.

## What's new in 2.86

- **A softer touch on rows.** Pressing a row (a category in Trends, a goal, a bill) lights it up in a soft rounded shape with room around the words, and it fades when you let go. Before, the row shrank inside a hard-edged box. Rows that only show information no longer react.
- **Plan's tabs float over a picture.** With a city or season on, the tabs sit in their own rounded glass bar instead of a flat strip across the view. When you scroll they join the title at the top as one solid bar, so nothing shows through. "Change a budget" has a proper pencil icon.
- **Summer's moon.** At night the drifting clouds smeared the moon into two. It now stays one clean moon.

Files changed: `public/index.html`, `public/sw.js` (cache `piggy-shell-62`), `SETUP.md`, `CLAUDE.md`, and tests. The sheet script stays at 25.

## What's new in 2.85

The cities and seasons, redrawn and alive:

- **Eight new places.** New York, Tokyo, Paris, San Francisco and the four seasons are now 3D scenes, each by day and by night, instead of flat drawings.
- **They move.** Water ripples, clouds drift, traffic crosses, smoke rises, stars twinkle, the Eiffel Tower sparkles, snow and petals fall. The view tilts as you scroll and change tabs, and light and dark follow the hour with a golden hour and dusk.
- **Room for the picture, if you want it (phones).** Settings → Appearance → View above the cards shows it on its own above your cards, Small or Big; swipe it to travel to the next place. It's off to begin with, so your numbers come first.
- **The lights are your savings goals.** After dark, the nearer you are to your goals, the more windows are lit. An entry in a savings category sends a ring of light across.
- **Settings → Appearance**, with a city or season picked: Moving picture on or off, Weather, and the size of the view above the cards. These three are for this device only.
- It stays a still picture with Reduce Motion on, draws less when you aren't touching it, stops when Piggy isn't on screen, and lowers its own detail if the phone can't keep up.

Files changed: `public/index.html`, `public/scenes/` (new pictures; the old drawings are gone), `public/sw.js` (cache `piggy-shell-61`), `SETUP.md`, `CLAUDE.md`, and tests. The sheet script stays at 25.

## What's new in 2.84

Touch and feel, from a list of nine design tips; most were already in Piggy, these weren't:

- **Things open from where you tap.** An entry's popup rises from its row. Popups opened from other rows were meant to grow out of the row but started above the screen; fixed.
- **One beat when it's saved.** The dot at the top beats once when your change has reached your sheet. On a computer the refresh arrow turns into a tick.
- **A softer edge.** Swiping where there's nothing further stretches less and less instead of following your finger; pulling a popup up by its handle does the same.
- **Easier to tap.** Expense and Income, the Plan tabs, store suggestions, quick categories, the month headings in Activity and a few small buttons answer across about 44 points.

Files changed: `public/index.html`, `public/sw.js` (cache `piggy-shell-58`), `SETUP.md`, `CLAUDE.md`, and tests. The sheet script stays at 25.

## What's new in 2.83

A security check-up: every way in was attacked on purpose, and what gave way was fixed.

- **Reminders:** a stranger could have stopped all reminders by signing up a device with a broken key, or used up the 20 device places. Broken keys are refused, one device's trouble no longer affects another, sign-ups and test pushes are limited, and other websites' pages are refused.
- **Backup files:** a doctored backup could run code in Piggy, or point a connected phone at someone else's sheet. Neither works now. Restoring a backup always keeps the sheet this phone is connected to.
- **A guard in the browser:** Piggy's page can only run its own script and only talk to its own site, Google's script service and Google Fonts. Other sites can't show Piggy inside theirs.
- **Passcodes:** the ones Piggy suggests are now 16 random letters and digits (they were guessable: 720,000 possibilities). If yours is easy to guess, Settings → Google Sheet says so and offers a stronger one. The first check when connecting no longer puts the passcode in the web address.
- **Sheet script 25 (optional, recommended):** a store, note, category, trip or goal that starts with `=` or `+` is saved as plain text instead of running as a formula in your sheet. Update as described above; it's a good moment to change the passcode too, since both need a new version deployed. Piggy works with older scripts as before.

Files changed: `public/index.html`, `public/sw.js` (cache `piggy-shell-57`), `public/_headers`, `public/script.txt` (script v25), `worker/index.js`, `SETUP.md`, `CLAUDE.md`, and tests.

## What's new in 2.82

- **Quiet look: charts.** Every bar is a soft grey, the bar you tapped (this month to start) takes your accent colour, and red still means over. This is on every chart: Trends, Savings and the popups.
- **Quiet look: the Plan tabs** (This month, Ahead, Trips, Savings) have their own background now, so scrolling no longer shows the page through the text.
- No sheet script change (still 24). The reminder server is unchanged.

Files changed: `public/index.html`, `public/sw.js`, `SETUP.md`, `CLAUDE.md`, `tests/specs/quiet.spec.js`.

## What's new in 2.81

- **A quieter look to try.** Settings → Appearance → **Look**: **Standard** (as before) or **Quiet**. Quiet keeps your colour, city or season and calms the surfaces: plain cards, one colour for every bar (the group colours shrink to small dots), the budget groups sit in one list, labels in sentence case, text tabs with a thin underline instead of pill switches, and a thin line for today on the month's bar. It is saved on this phone only (not synced), and off until you pick it.
- **A new colour, Paper & ink** (first in Appearance → Colors): warm paper by day, ink by night, navy accent. It goes with Quiet but works with Standard too.
- **The winter scarf.** The opening screen's winter piggy now wears its scarf round its neck with a knot and two ends, clear of the coin slot.
- No sheet script change (still 24). The reminder server is unchanged.

Files changed: `public/index.html`, `public/sw.js`, `SETUP.md`, `CLAUDE.md`, `tests/specs/quiet.spec.js`.

## What's new in 2.80

- **A better piggy icon.** The app icon uses the same pig as the opening screen now: the ear on its head (it was on the back and looked like a fin), a pink snout with the nostrils on its front, and the coin right over the slot in the middle of its back. It's the same in the icon picker (Settings → Appearance) and in the tab and Home Screen icons.
- **To see it on your Home Screen you have to remove Piggy and add it again.** iPhone only reads an app's icon when it's added. Before you do: removing Piggy from the Home Screen also removes the copy it keeps on the phone, so make sure the sync dot is green (nothing waiting to send) and have your sheet's web app URL and passcode ready to connect again. Everything else comes back from your sheet.
- No sheet script change (still 24). The reminder server is unchanged.

Files changed:
- `public/index.html` (the pig in `ICONS.piggy`, and the inline Home Screen and tab icons)
- `public/icon-192.png`, `public/icon-512.png` (also used as the maskable icon and for reminder notifications)
- `public/sw.js` (cache `piggy-shell-54`)

## What's new in 2.79

- **A tidier piggy on the opening screen.** The ear moved from the pig's back (where it looked like a fin) to its head, above and behind the eye, with a pink inside. The snout has a pink front with the nostrils on it. The coin slot stays in the middle of the back, and the coin drops right into it (a test checks the coin, the sparkles and the circle that shows the app all line up with it). The ear is smaller and tucked into the body with no gap. The winter scarf now wraps round the pig's body behind its head (striped, with a knot and two short ends), the spring flower is tucked behind its ear, and the autumn leaf sits on its back. The summer sunglasses are as they were.
- The Home Screen icon uses the same pig and still has the old ear on its back. It's unchanged for now: iPhone only updates an app's icon when it's removed and added again.
- No sheet script change (still 24). The reminder server is unchanged.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-53`)

## What's new in 2.78

- **A coin-drop opening.** It replaces the icon that drew itself. The screen is a solid colour for the season (winter blue, spring rose, summer teal, autumn rust; darker in dark mode), with snow, petals, leaves or golden glints drifting down. The piggy walks in from the left, a coin falls from the top of the screen into its slot, the piggy squashes and hops, a few sparkles fly, its name fades in, and a circle spreads from the slot to show the app, with the cards rising in.
  - The season comes from today's date (December to February winter, March to May spring, June to August summer, September to November autumn, northern hemisphere), whatever background you've picked. The piggy wears something for it: a scarf, a flower, sunglasses, a leaf (the pig itself was tidied in 2.79).
  - **The first open of each day** plays all of it (about 2 seconds). **Later opens that day** get a quick version (about 1 second). **Tap the screen** to skip it at any time.
  - **Settings → This phone → Opening animation:** Once a day (the default), Every time, or Off. With Reduce Motion on, you get the piggy and its name for a moment, with nothing moving.
  - It still doesn't play after Piggy reloads itself for an update, or when Piggy opens straight to a new entry (Quick add).
  - The phone remembers which day it last played the full version in its own storage (`piggy.splashDay`), not in your data.
- No sheet script change (still 24). The reminder server is unchanged.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-52`)

## What's new in 2.77

- **What-if 2.0: build your own, step by step.** Plan → Ahead → **Try a what-if** opens on **Build my own**. The old two (**My average**, **Different income**, shortened from "A different income") are still there as tabs. Five steps, each showing its own sum, so no number comes from nowhere:
  1. **What would come in?** Sales (or any new money) a month, and how long until they get there (right away, or building up over 3, 6 or 12 months).
  2. **What would it cost?** Monthly or yearly costs, a start-up cost paid once, or a share of sales (fees, materials). A running total sits under the list. **Ideas for more costs** lists common side-business ones.
  3. **What would you keep?** A small profit and loss: money in, less fees and running costs, profit, less tax, what you keep. It says where you break even, and how much of each $1 in sales you keep. Taxes start at 25% (None, 15%, 25% or 30%): profit from a side business is usually taxed. A rough guess, not tax advice.
  4. **What does that do to your plan?** Your plan today written out ($5,400 income − $4,740 spending − $540 savings = $120 unplanned), plus what the business keeps, plus any change you add here (spend less, or more, on a category; you can free up at most what's budgeted there), equals your unplanned money with this.
  5. **Is it worth it?** The sales you'd need a month: to break even, to pay the start-up back in 6, 12, 24 or 36 months, to take home an amount you choose, and (if you changed something in step 4) to keep your plan as it is. Below, a month-by-month chart of the first year and when it pays back.
- A bar stays at the top while you scroll: what the business keeps, and your unplanned money today → with this (green if you're no worse off, amber if worse off but still positive, red if short). Tap it to jump to step 3.
- **See an example side business** fills in sample numbers so you can see how the steps fit; the Undo puts it back.
- It's a sandbox: nothing is saved to your plan or your sheet. The scenario stays on this phone until you **Start over**; it isn't synced to other devices.
- No sheet script change (still 24). The reminder server is unchanged.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-51`)

## What's new in 2.75 (sheet script 24)

- **The savings hub matches your sheet.** Plan → Savings used to add up only what you logged going into each savings category, so money used from an account and never logged in Piggy was never taken off (your "savings" showed about $11,000; your sheet says $1,645). With script 24, Piggy reads the savings section at the bottom of each year's tab: each account's amount under every month ("Current" or "running total") and what was used beside it.
  - Each account shows the sheet's amount for the latest month it has (this month, at most), plus anything you've logged in Piggy for that account after that month. So a deposit logged before the sheet catches up still counts, and nothing counts twice.
  - The top of the hub shows **In your savings now** (all accounts together), what you saved this year, and what was used this year.
  - An account that's only in an older year's section (like "travel fund", renamed "travel savings") drops off, unless you've logged money into it since; then it shows last year's amount plus what you logged (e.g. **auto fund**: your $300 from Nov 30 isn't in the 2026 section, which has no auto fund row; add a row there if you want the sheet to track it).
  - Without the script update, the hub works as before and says so.
- **Update the sheet script** (steps at the top of this file), then **pull down to refresh once** in Piggy so it reads every tab fresh.

Files changed:
- `public/script.txt` (script version 24: reads the savings section; spending rows are read exactly as before)
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-49`)

## What's new in 2.74

A review of every screen and popup (in light and dark, at iPhone sizes, with Extra-large text, and as a new user), fixing what didn't meet the bar:
- **Past trips are readable.** Plan → Trips faded past trips, which pulled their text below the contrast Piggy holds everything to (3.4:1 against 4.5:1). They're no longer faded; the "Done" label marks them.
- **Small buttons are easier to hit:** the ⓘ notes, small buttons like Review and Use, Cancel and Done at the top of popups, Expense / Income when editing, and Get started on the sample numbers now answer to a full fingertip (44 points), with no change to how they look.
- **Month's main card** no longer repeats itself when you're over: the label reads "Everyday spending, over by" and the spent amount shows once.
- **Fixed: opening a goal** said "Enter a target and a date…" even though it had both; it now shows what it takes each month straight away.
- No sheet script change (still 23). The reminder server is unchanged.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-48`)

## What's new in 2.73

- **Savings hub: Plan → Savings** (the section that was called Goals). At the top: what you've saved this year, this month against what you planned, the share of what you earned, and the total since your first entry. Then the last 12 months as a chart, and every savings or investing account (each category in your Savings group, plus any a goal grows from) with its total, this year, this month, and its goal's progress. Tap one for its details. Your goals and past budget changes are below, as before.
- Month's **Savings** group has a **See savings** button that opens it.
- The numbers come from what you already log: money put into a Savings category, less anything marked "paid with savings" from it. They're what you put in, not account balances, so investment growth isn't included. An account you only ever paid from (nothing logged going in) shows what was paid from it instead of a minus balance.
- No sheet script change (still 23). The reminder server is unchanged.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-47`)

## What's new in 2.72

- **Opening the app:** instead of a blank white screen, the iPhone shows Piggy's colour (light or dark) while it starts, then your icon draws itself (its outline traces in, then it fills) and the app fades up behind it (about 1.3 s, never waiting on the sheet: the app is drawn from this phone's copy underneath). It doesn't play again when Piggy reloads itself for an update, or when it opens straight to a new entry (Quick add).
- **Cards rise into place** one after another when the app opens and when you change tabs, and their budget bars and chart columns grow. With Reduce Motion on, things only fade in. With frosted glass on, cards slide without fading (fading would switch the frost off).
- **Little wins:** the + button bounces when a new entry is saved; checking off the last bill of the month bursts into confetti.
- iOS reads the start-up pictures when an app is added to the Home Screen, so the blank-screen part may only show after removing Piggy from the Home Screen and adding it again. That's optional: removing it also removes this phone's copy and its connection, so first make sure the sync dot is green (nothing waiting), and have your sheet's web app URL and passcode ready to connect again. The icon, the rising cards and the rest work without it.
- No sheet script change (still 23). The reminder server is unchanged.

Files changed:
- `public/index.html`
- `public/launch/` (new: 22 plain start-up pictures, one per iPhone screen size, light and dark)
- `public/sw.js` (cache `piggy-shell-46`)

## What's new in 2.71

- **A new trip pops up to be set up.** When you make a trip from an entry (Trip → + New trip) and save the entry, the trip opens in a popup titled **Set up …** so you can put in its real dates (flights are often bought months before), a budget and a colour. Make more than one with **Save & add another** and they come up one after another. **Cancel** leaves the trip as it is, starting on the entry's day; you can still change it in Plan → Trips.
- **Trips have colours.** Pick one in **Plan → Trips → (a trip) → Edit**. The trip's dot uses it everywhere, and entries in the trip show its name on a tint of that colour in Activity. New trips get the colour fewest trips have.
- Colours are kept with your settings (the sheet's "app settings" tab), so they reach your other devices. The Trips tab in the sheet doesn't change.
- No sheet script change (still 23). The reminder server is unchanged.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-45`)

## What's new in 2.70

- **Fixed: a trip made from a new entry could be lost.** Under **Trip → + New trip**, only the **Create** button made the trip. Typing the name and then tapping **Save**, or the keyboard's return key, saved the entry without the trip, so it was nowhere in Plan → Trips. Now all three make the trip, put the entry in it, and send it to the sheet. The message after creating one now points to **Plan → Trips** (it said Trends).
- Entries in a trip were already marked in Activity: a dot and the trip's name under the store.
- No sheet script change (still 23). The reminder server is unchanged.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-44`)

## What's new in 2.69

- **Fixed: tapping Appearance in Settings opened Categories.** Settings slides up for about half a second; a tap during the slide went to whatever row had moved under your finger by the time you lifted it. Now the tap goes to what you pressed, in any popup.
- **Store suggestions are only taps now.** Pressing and holding a name under the store / from box used to stop Piggy suggesting it, and a slightly long tap could do that by accident. That's gone. **Settings → Name suggestions** now appears only when some names were hidden before, so you can tap **Show again** on them; once none are hidden, the section goes away.
- No sheet script change (still 23). The reminder server is unchanged.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-43`)

## What's new in 2.68

- **Seasons have their own colours.** Spring is blossom pink, Summer sea blue, Autumn rust and Winter icy blue: the glass takes a light tint of the season, and buttons, links and the selected tab use its colour. Cities keep the clear, neutral glass from 2.67. Red, amber and green still mean over, needs attention and done.
- **Clearer glass** for every city and season: less tint, a softer, stronger blur, and a thin bright edge along the top of each card and the tab bar. Text was measured over the pictures, in light and dark, and still reads at 4.5:1 or better; the greens, reds and ambers on the light glass are a shade deeper for that.
- **Category picker, with the keyboard up:**
  - the search box sits right above the keyboard (the room kept for the Home Screen bar is dropped while the keyboard covers it);
  - "+ Create …" has space between it and the first match;
  - when the iPhone scrolls the page while you type (for example when making a new category), the picker follows, so the entry behind it no longer shows;
  - making a new category hides the search bar, so the form gets the room.
- No sheet script change (still 23). The reminder server is unchanged.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-42`)

## What's new in 2.67

- **Cities and seasons are clear frosted glass.** With a picture picked (Settings → Appearance → Cities or Seasons), the cards, the tab bar, popups and the + button no longer keep the colours of the colour look you had before (an Ember-red + button over New York, say). They're neutral glass, a little more see-through than before, with a calm blue for buttons and the selected tab. Red, amber and green still mean over, needs attention and done. Your colour look stays saved: pick a colour again and it comes back.
- Picking a ready-made look or **Surprise me** now switches from a picture back to colours, since their colours wouldn't show over a picture.
- No sheet script change (still 23). The reminder server is unchanged.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-41`)

## What's new in 2.66

- **More useful insights** (Trends → **See all**). Four new ones, each pointing at something you can do:
  - **Ahead of usual this month:** a category where you've spent a lot more by today than you usually have by this day of the month (from the last 6 months), while there's time to slow down. Tap one to see that category.
  - **Charges that come back every month:** the same store at about the same amount month after month that isn't on your bills list (streaming, apps, memberships), what they add up to in a year, and any that **went up** in price. Rent-like regular bills and places you shop often are left out.
  - **The budget that keeps slipping:** an everyday budget that's gone over in most of the last 6 months, by how much, the budget that would match what you really spend, and (when it fits) how many fewer trips a month to its most frequent store would close the gap.
  - **What a habit costs in a year:** the small purchase you make most often, what it adds up to over a year, and what one fewer a week would keep.
- **Split across categories** and **Spread over a few months** are switches now, like the rest of More options; turning one on shows its choices underneath.
- **Fixed: the entry didn't take its full height back when the keyboard went down.** If the iPhone put the keyboard away while the box you'd been typing in was still selected, the entry stayed squeezed into the space above where the keyboard had been. It now grows back once the keyboard has stayed down for a moment.
- No sheet script change (still 23). The reminder server is unchanged.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-40`)

## What's new in 2.65: splitting a bill

- **Split with any number of people.** In a new expense (or an existing one), **More options → Split with others** (a switch). Then:
  - **People, including you** with − / + (2 up to 30): what the others owe is worked out as an even split, and you can still type an uneven amount;
  - **Paid you back** with − / +: how many of them have paid you so far.
- **What counts is what you've really paid.** A split bill counts in full until people pay you back; each payback brings it down by their share. (Before, only your share counted from the start, and paid back was all or nothing.)
- **Owed to you** (Activity, or the reminder on Month) shows each split as "1 of 3 paid back · $60.00 left", with **+1 paid back** and **All paid back** (each with Undo).
- **Activity** shows a split bill's amount as what it costs you now, with "of $120.00" (the full total) under it, and "1 of 3 paid back".
- **In your sheet:** the "owed back" column of a split made in 2.65 holds what's been paid back so far, and "paid back" the date of the latest payback; the note ends with the split, like "$90.00 owed by 3" (the app hides that part). So the sheet's own "amount − owed back" counts the same as the app. Owed entries from before 2.65 are untouched and work as they did; if you open one and save it, it switches to the new way (owed by one person; if it was already paid back, it stays paid back).
- **More options is one tidy list:** Refund or return (a switch), Trip, Paid with, Split with others, Split across categories, Spread over a few months, Notes, evenly spaced.
- No sheet script change (still 23). The reminder server is unchanged.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-39`)

## What's new in 2.64

- **The category list closes like any iPhone sheet.** Pull it down (from its top, or from the list when it's scrolled to the top), or tap **Cancel**, now at the top right under a small handle. Before, the only way out on the phone was a small Cancel beside the search box at the bottom, so it felt like you had to pick a category to get out.
- **Closing without choosing changes nothing:** an entry keeps the category it had.
- **An expense or income still can't be saved without a category.** If it has none, Save says "Pick a category.", scrolls to the category field and outlines it in red until you pick one.
- No sheet script change (still 23). The reminder server is unchanged.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-38`)

## What's new in 2.63: payment plans

- **Each purchase you're paying off has a Payment plan.** Open it from **Plan → Ahead → Paying off** (tap the purchase), or from any of its payments in Activity (**Payment plan ›**). It shows:
  - what's paid and what's left, with a progress bar;
  - **this month's payment**, which you can change: paid extra this month? Type the real amount and the rest of the schedule shrinks as you type (or grows, if you paid less);
  - **then pay the rest**: over a number of months (− / +), at a **monthly amount** you pick (finishing sooner or later), or **pay it all now**;
  - **every payment month by month**, marked this month or coming, updating as you change anything above;
  - **Change the total** (for a partial refund or an add-on), and **Delete the whole purchase** (two taps, with Undo).
- **Save the plan** changes this month's entry to the amount you typed (it goes to your sheet), and the later payments follow the new schedule as their months come. Undo puts it all back.
- This replaces "Change the spread", which sat inside a payment's edit form and, from Plan → Paying off, opened the payment inside the Activity list on the phone.
- No sheet script change (still 23). The reminder server is unchanged.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-37`)

## What's new in 2.62

- **Tap a bar, see its number.** Charts that start on a particular bar (next month in "Your year has seasons", your busiest day in "big spending day", this month in a category's charts) put the line above the bars back on that bar every time they redrew, so tapping another bar highlighted it but the line kept saying December or Saturday. Each chart now starts on its bar once, then follows your taps. Charts inside popups (a category, **See all** insights) also redraw their line when you tap.
- **A category's chart no longer switches your month.** Tapping a month in a category's 12-month chart used to move the whole app to that month. It now just shows that month's amount (and its budget) on the line above the bars; the popup and the Month tab stay on the month you're looking at.
- **Check-offs stay inside their card.** A bill you check off (or skip, or put off), a trip suggestion you dismiss, and an entry you delete from a list used to slide sideways as they faded, which pushed them past the edge of their card. They now fade and settle slightly where they are.
- No sheet script change (still 23). The reminder server is unchanged.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-36`)

## What's new in 2.61

- **A weekly check-in reminder.** Settings → Reminders → **Weekly check-in**: a notification on Sunday at 9 am for the weekly check-in (a look back at the week before). It and **A new month** are now simple on/off switches; bills keep their choice of the day before, on the day, or off. Already have reminders on? The weekly one starts on by itself; switch it off if you don't want it.
- **One home for bills.** Recurring bills are in **Plan → Bills** (the same list Settings used to open). The list now has a **Reminders** row that opens the reminder settings.
- **A shorter Settings.** Its "Everyday" part is down from five sections to two:
  - **Reminders** now also holds **Email alerts** (the daily email from your sheet), so both ways Piggy reaches you are in one place.
  - **This phone** now also holds **Quick add** (open straight to a new entry).
- **A shorter Trends on the phone.** It leads with its three most useful cards: the top "Worth knowing" note (**See all** for the rest), **Where it went**, and **Spending vs income**. The spending calendar, last month's recap and **Compare months** are one tap away under **More**. The page is about a third shorter. A computer still shows everything.
- **Under the hood:** the code behind every button (one switch of about 1,000 lines) is split into nine smaller parts by area, with a new check that every button still has something to do. Nothing you'd notice.
- No sheet script change (still 23; 22 works too). The reminder server is unchanged.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-35`)

## What's new in 2.60: reminders

- **Reminders on your iPhone (and Mac).** Settings → **Reminders** → **Turn on reminders**, then allow notifications. You get:
  - a notification at 9 am **the day before a bill is due** (or **on the day**, or off), for bills not yet checked off, skipped or on autopay;
  - one on **the 1st of each month** to look over the budget (can be turned off).
  - **Send a test** checks it works. Tapping a notification opens Piggy.
- **On iPhone it works in the Home Screen app** (iOS 16.4 or later), not in a Safari tab. Allow notifications when asked; if you said no, turn them on in the iPhone's **Settings → Notifications → Piggy**.
- **How it works:** Piggy now has one small piece of server, a Cloudflare Worker (`worker/index.js`, free plan), next to the app. The app works out the reminders and sends the Worker just their words and times (for example "Rent is due tomorrow · $1,500.00"); the Worker sends each one at its time through Apple's push service, encrypted so only your phone can read it. It never sees your sheet, its address, your passcode or your entries. Everything else on the site is still the same static files.
- **Nothing to set up in Cloudflare.** The Worker makes its own key the first time it's used and keeps its list in a Durable Object (free plan, created by the deploy). Each branch preview gets its own separate one, so trying a preview never touches the live reminders.
- The reminder list updates by itself whenever Piggy syncs or you change something, so a bill you check off isn't mentioned. If Piggy isn't opened for six weeks, reminders stop until it is.
- No sheet script change (still 23; 22 works too).

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-34`; shows the notifications)
- `worker/index.js` (new: the reminder Worker)
- `wrangler.jsonc` (the Worker, its Durable Object, and the same for previews)

## What's new in 2.59

- **Easier to read, in every colour look.** The lightest grey text (dates, small labels) is a shade darker, so all text now clears the accessibility standard (4.5:1) on every tab, in light and dark. The Month card's grey text uses the next shade on its tinted background. The spending calendar's numbers are larger, and its coloured days are lighter tints with dark text (the darkest days keep white on the accent colour).
- **VoiceOver** now hears which tab you're on ("Month, current page"), which option is picked in switches like Expense / Income or One total / By category, and headings in order.
- **One colour language:** red means over or late, amber means needs your attention (due, waiting, not saved yet), green means done or under. Spending going up is red everywhere now (two cards used amber).
- **Empty screens lead somewhere.** A month with no budget and nothing logged offers **Set a budget** and **Add an expense** (instead of a green "$0 ahead"). Trends with nothing logged says so in one line. A search with no hits says "Nothing matches … in any month" (it always searched every month), or, with a month picked, offers **Look in all months**.
- **Wording:** messages say "sheet script" instead of "Code.gs"; the × on reminders reads "Hide this" to VoiceOver; the icon names "Runway" and "Runway green" are now "Strip" and "Deep green"; "Runway" is no longer offered as a Home Screen name (if it's yours, it stays). Popups close with **Done**, or **Cancel** when they hold something you might not want to keep (New entry and Edit entry said Close).
- **Calmer pictures.** A soft wash sits over the city and season pictures (white by day, black at night), and the swipe tip in Activity gets a backing, so text and numbers stand out.
- No sheet script change (still 23; 22 works too).

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-33`)

## What's new in 2.58

- **Fixed: an edit could save over the entry next to it.** Entries read from the sheet are named after their row, and a new entry at the top of a month (from this phone or another device) moves every row below it down one. If Piggy picked up the sheet's newer copy while an entry was open for editing, Save could land on the entry that had moved into that row: the edited entry then appeared twice on the sheet (before and after) and its neighbour was overwritten. Entries now keep their name across refreshes, so an edit, a delete or an Undo always lands on the entry you opened. This affected 2.57 and earlier too, on the phone and the computer.
  - **If it happened to you:** of the two copies, the one that is in the wrong place is where another purchase used to be. Look at the entries just above and below it in that month, and use the sheet's **File → Version history** to see what that row held before, then add it back. Delete the extra copy.
- Also fixed in the new edit popup: a sync finishing while it was open closed it, and a refresh could redraw it and drop what you'd typed.
- **On the phone, an entry opens in its own popup** when you tap it in Activity (or in a category's list). Save, Cancel and Delete sit pinned at the popup's foot, so they're always in reach (inside the list, Save could end up under the tab bar). Opened from a category's popup, it goes back there when you're done. A computer keeps the panel beside the list.
- **Messages and Undo sit at the bottom on the phone**, just above the tabs, and **Undo stays 7 seconds** (it was 4). Swipe one down to put it away. With a popup open they show at the top, clear of its buttons.
- **Month leads with the answer.** Your number comes first; the reminders (review the budget, a bill to check off…) come after it, one at a time with "+N more".
- **Numbers are final the moment the app opens.** They used to count up from 0, so the first thing you read was wrong for half a second. A number that changes while you watch still counts to its new value.
- **Small controls are easier to hit.** The month arrows, sync dot, settings, the × on reminders, chips and text links now answer a tap across at least 44 × 44 points (Apple's minimum), without looking any bigger.
- The keyboard for amounts stays the iPhone's own (Piggy's keypad is still an option: Settings → This phone → Typing amounts).
- No sheet script change (still 23; 22 works too).

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-32`)

## What's new in 2.57

- **Stuck changes are said in words on the phone.** When changes can't reach your sheet, a line appears under the header: "Offline · 1 change waiting to send" (or "Can't save on this phone"). Tap it for Sync status. It goes away by itself once everything is sent. On a computer the words stay in the header as before. (Beside the month they would squeeze its name, which is why the phone only showed a dot.)
- **Sync status keeps a short record of problems** (the last 30, on this device only; they don't sync), shows how long a change has been waiting, and has **Copy details**: a plain summary (version, script version, what's waiting, recent problems) to paste into a message. It never includes your passcode or sheet address.
- **A nudge after a day.** If a change has been waiting more than a day, Piggy says so once each time you open it ("1 change hasn't reached your sheet since Monday"), with **See why**.
- **Totals are rounded to the cent** as they're added up, so a category that's spent exactly its budget counts as exactly on budget (adding in floating point gave things like 0.30000000000000004).
- **New tests** for the journeys that had none: changing a budget in Plan, splitting a purchase across categories, spreading one over months (including the next part arriving when its month comes, once), a new trip, and a savings goal. Plus the error record, the stuck line and the one-day nudge.
- No sheet script change (still 23; 22 works too).

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-31`)

## What's new in 2.56 (sheet script 23)

- **Nothing is lost quietly when the phone is full.** If the phone ever refuses to save (its storage is full), Piggy says so, sends what's waiting to the sheet straight away, and the sync dot stays red ("Can't save on this phone") until saving works again. Piggy also asks the browser to keep its data when space runs low.
- **The right day after midnight.** With Piggy left open past midnight, a new entry used to be dated the day before. It now gets the new day, and the screen moves on to it (and to the new month on the 1st) by itself.
- **Safer backups** (Settings → Backup):
  - An exported file leaves out your sheet's address and passcode, so a backup that ends up somewhere else can't open your sheet. Restoring it keeps the sheet this phone is already connected to.
  - Import asks for a second tap ("Replace all? Tap again"), and the "Backup restored" message has **Undo**.
- **A damaged saved copy is set aside.** If what the phone saved can't be read, Piggy keeps it under its own name (`runway.v1.damaged`) instead of saving over it, and tells you to reconnect your sheet.
- **Sheet script 23** (optional, but recommended; Piggy keeps working with 22):
  - **A sheet that has seen many saves no longer gets stuck.** The script's list of finished changes outgrew Google's 9 KB limit for one setting after about 400 saves; from then on, each save was written to the sheet but reported as failed, so Piggy retried it and wrote it again. It now keeps the last 150, and a save is never reported as failed because of that list.
  - **The passcode stays out of web addresses.** Piggy reads the sheet with a POST (passcode in the body) instead of putting it in the address, where Google's logs keep it.
  - **Wrong passcodes are slowed down.** After 20 wrong passcodes in 10 minutes, the script refuses every request for 10 minutes. Piggy says "Too many wrong passcodes were tried…" and retries by itself.
  - To update: follow "Updating the sheet script" above (keep your passcode, then **Deploy → Manage deployments → New version**). No need to run piggySetup again.
  - If you see duplicate rows from before, they came from the stuck list; delete them in the sheet by hand.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-30`)
- `public/script.txt` (script version 23)

## What's new in 2.55

- **Appearance has three kinds of look: Colors, Cities and Seasons.** Settings → Appearance opens on the kind you're using.
  - **Colors** are the colour looks you have now. Picking one means no picture, exactly as before (still the default).
  - **Cities:** New York, Tokyo, Paris, San Francisco. **Seasons:** spring, summer, autumn, winter. Each puts a picture behind the app that stays put while you scroll; the colour look you had keeps giving the accents.
  - **Every picture has a day and a night version.** They follow Light / dark (or your phone, with Match device): daytime skylines, the Eiffel Tower lit gold at night, a moonlit sea, snowy pines under the moon.
  - The phone's status bar takes the colour at the top of the picture.
  - A picture is only downloaded once you pick it (1 to 4 KB each), then the app keeps it for offline use.
- **Frosted glass.** With a picture, cards, lists, the tab bar and popups turn to frosted glass, so the picture shows through softly. Turn Frosted glass off to keep solid cards over the picture. If your phone's Reduce Transparency setting is on, cards stay solid.
  - With glass on, screens slide into place instead of cross-fading. A fade over frosted cards switches their blur off until it ends, which showed the picture sharp for a moment before the frost.
- Your choice syncs to your other devices with the rest of Appearance. No sheet script change (still v22): the script keeps new settings as they are.
- Speed: a picture alone costs nothing while scrolling. Frosted glass makes the phone blur the picture behind every card as you scroll; if scrolling ever feels less smooth, turn glass off.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-29`)
- `public/scenes/` (new: the pictures, a day and a night file for each)

## What's new in 2.54

- **The computer layout fits any window.** In Activity, an entry you open keeps Delete / Cancel / Save in view:
  - In a short window the fields scroll and the buttons stay pinned at the panel's foot (a Mac hides scrollbars, so they used to look cut off).
    The bar sits exactly on the panel's edge however far you scroll, with nothing showing beneath it. In preview mode, the "Preview data" note now sits above the buttons.
    The New entry panel's Add bar (also on the phone) no longer creeps up 14 px when you scroll to the end.
  - The panel now starts at the top of the page and is never taller than the window. The search bar moved into the list's column to make room.
  - Between 960 and 1099 px wide (about half a laptop screen) the panel used to sit under the whole list. It now floats over the list's right side while an entry is open.
  - The table follows its own width: when it's narrow, Details steps aside so store and category stay readable.
- **Opening a side panel no longer nudges the page behind it.** On a Mac that shows scrollbars, the page used to jump sideways by the scrollbar's width whenever a panel opened (a category, Review & save, Settings…). The page now keeps its width, and the panel still reaches the window's edge. Bars pinned to the window (Plan's "1 change · Review & save", the message at the bottom) stay put too.
- **Mark a bill paid from its popup.** Tap a bill in Month → Bills. If it's due later this month and not paid, **Mark paid early** logs the payment today and ticks off that due date. If it has no due date, **Mark paid** logs its budgeted amount as the payment (today, or the last day of a past month you're looking at). Undo takes it back out. No sheet script change: it's an ordinary entry.
- **Back buttons on stacked popups.** A popup opened from another popup (Bills from Settings, for example) now shows **Back**, which returns to the one underneath, instead of Done closing both. On the phone too.
- **Quick clicks after switching tabs aren't lost.** A mouse press during the tab cross-fade, released just after it ended, used to go nowhere. It now clicks what's under the pointer.
  - Phones and the iPad-size layout are unchanged.
- No sheet script change (still v22).

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-28`)

## What's new in 2.53

- **Sheet script v22: full reads only re-read what changed.**
  - Each expense or income tab has a stamp that moves when the app saves into it. A tab whose stamp hasn't moved comes from Google's script cache (kept up to 6 hours) instead of being read again. A yearly grid also follows its year's tabs, and the budget follows the "everything" stamp.
  - Any change made by hand in the sheet, rows or tabs added or removed, and budget or trip changes move one stamp for everything. A hand edit can't always say which tab it was in, so it's treated as everything.
  - Settings, goals and bills don't disturb the cache.
  - Pull-to-refresh, the daily full read, a refused save, and any read before the hand-edit watcher is on read every tab.
  - Updating: paste as described above. No new permission, and no need to run `piggySetup` again if the watcher is already on (Apps Script → Triggers lists `piggyChanged`).
- **A change the sheet can never accept no longer blocks the queue.** Errors the script returns for the change itself are dropped with a message:
  - `bad_prefs`, `bad_year`, `bad_request`;
  - `no_tab`, `no_budget_found`;
  - `no_room_for_column`, `no_room_for_trip_column`.

  Google's own hiccups keep retrying. A wrong passcode still holds everything, on purpose.
- **A tap during the tab cross-fade is no longer lost.** It ends the cross-fade and goes to what's under your finger.
- **Tests:**
  - `tests/script/` runs the real sheet script against a fake of Google's services (`npm run test:script`, 12 checks).
  - New browser tests for the queue, the cross-fade tap, and when Piggy asks for a fresh read.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-27`)
- `public/script.txt` (script v22)

## What's new in 2.52

Phase 4 (haptics).

- **One kind of tap everywhere.** On iPhone it was already one pulse; the two names only differed on Android. Piggy taps:
  - when something is saved (with Undo) and when a delete asks "Sure? Tap again";
  - when a swipe has gone far enough to act: delete or change a row, close a popup, go back from the edge, change month or Plan step, pull to refresh;
  - on press-and-hold of a name suggestion, and when you turn haptics on.
- **Turning them off:** Settings → This phone → Haptics → Off. This is per device, so it doesn't change your other devices.
- **A closed entry sheet no longer keeps its form in the page.** Opening an entry afterwards put a second entry form (same ids) on the page; harmless today, but the kind of thing that once made saves go nowhere.
- **New tests:**
  - `tests/specs/haptics.spec.js` checks one tap per save or confirm, no phantom clicks, focus kept, and Off silences everything.
  - `tests/specs/entries.spec.js` checks only one entry form is on the page at a time.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-26`)

## What's new in 2.51

Phase 3 (polish).

- **Larger text no longer pushes popups off the screen.** The text-size setting zooms the page, which also multiplied every screen-based size. With Larger text, the New entry sheet started 69–88 px above the top of the screen, hiding its title and Close.
  - The zoom is now published as `--z`, and screen-based sizes divide by it.
  - The screen tests check the popup's top is on screen at every size and text size.
- **Screen-based sizes use `dvh`** (the height you can actually see between Safari's bars), with `vh` as the fallback.
- **Status bar and splash colours** start as the default palette's background everywhere (the page meta tag and the manifest); Piggy still switches to your palette before it draws anything.
- **Wide layout (Mac):** the sidebars keep their scrolling to themselves.
- **Audit, no change needed:**
  - Every fixed bar, popup and toast already allows for the notch and home bar.
  - The main page's own bounce stays off, so Piggy's pull-to-refresh works.
  - The keyboard-fit motion of the entry sheet is unchanged; it needs real-phone judgement.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-25`)
- `public/manifest.webmanifest`

## What's new in 2.50

Phase 2 (motion). Everyday animations now move only things the phone's graphics chip can draw by itself (position and fade); none of them resize or repaint the page on every frame any more.

- **Opening an entry, adding one, swiping one away, dismissing a reminder, and opening a Month group or a Settings section** used to animate height. Now the section opens at once, what's below glides from where it was, and the new content fades in.
- **Tab switches use a View Transition** (iOS 18+). The old screen holds still while the new tab is drawn, then the two cross-fade. With reduced motion, or on an older phone, the old slide-in is kept.
- **Progress bars** grow by scaling instead of animating their width.
- **Highlights and the loading shimmer** fade or slide a layer instead of animating background colours.
- **Popups** (the entry sheet and the category picker) rise on the iOS curve.
- A new test (`tests/specs/motion.spec.js`) fails if any of these animate anything other than transform or opacity.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-24`)

## What's new in 2.49

Phase 1 (speed).

- **Calmer opening.** When nothing changed in the sheet since the last time, Piggy keeps the screen as it is after checking in, instead of rebuilding and redrawing everything.
- **Faster checking in with script v21** (run `piggySetup` once, see above). The script keeps a "last changed" stamp, updated by:
  - saves from the app;
  - typing in the sheet;
  - adding or removing rows or tabs by hand (a watcher the script installs itself).

  When nothing changed, it answers "same as before" without reading any tab. Piggy still reads everything:
  - once a day;
  - when you pull down to refresh;
  - after a save the sheet refused.

  Works with the old script (v19) too, just without the speed-up. Piggy now waits up to 45 s for the sheet (it was 25 s), since a full read of a real sheet can take 7–14 s and sometimes longer.
- **A settings update no longer holds up checking in.** When only a settings update is waiting, Piggy asks for the sheet at the same time instead of after it.
- **Classic fonts come with the app** instead of from Google Fonts, so a fresh open doesn't wait on Google.

Files changed:
- `public/index.html`
- `public/sw.js` (cache `piggy-shell-23`)
- `public/script.txt` (script v21)
- `public/fonts/`: DM Sans and Fraunces, with their OFL licences
- `public/_headers` (font caching)
- `wrangler.jsonc` (`previews` block, for branch preview links)
