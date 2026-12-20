# Hive — tests and screen URLs

## Run the logic tests

The suite is dependency-free (no npm install). From the app folder:

```
node tests/logic.test.js
```

It prints `PASS n / FAIL n` (and each failure). It exits with code 0 when everything passes, 1 otherwise. It covers every rule in `js/logic.js`: modes (§6.1), honey and totals/saved (§6.2), monthly save (§6.3), the edit window (§6.4), plan drafting and auto-accept (§6.5), rough-day prompts (§6.6), the urge pause (§6.7), the weekly-review rules summary (§6.8), the day-rollover and other §6.9 edge cases, day types (§5.10), comb fill (§5.11), Nektar weeks-to-go (§5.12) and the local no-AI matcher (§8.6). Acceptance items 17 and 19 (the logic parts) are exercised directly.

## Screen URLs (screenshot testing)

Open `index.html` and add `?seed=demo` for the demo data that matches the mockups, plus `?screen=<id>` to jump straight to a screen. The ids are the same as `ref/screens.html`:

```
?seed=demo&screen=setup-ideal-day
?seed=demo&screen=setup-draft
?seed=demo&screen=setup-guided
?seed=demo&screen=home-wake
?seed=demo&screen=home-leave
?seed=demo&screen=home-work
?seed=demo&screen=home-day
?seed=demo&screen=home-evening-plan
?seed=demo&screen=bedtime
?seed=demo&screen=bad-day
?seed=demo&screen=away-day
?seed=demo&screen=log
?seed=demo&screen=snack-urge
?seed=demo&screen=hive
?seed=demo&screen=rewards
?seed=demo&screen=history-month
?seed=demo&screen=history-day
?seed=demo&screen=weekly-review
?seed=demo&screen=day-type-sheet
?seed=demo&screen=edit-sheet
```

Each `?screen=` id pins an appropriate time-of-day, so e.g. `home-work` renders At-work mode and `bedtime` renders the dimmed Bedtime mode.

## Fixed simulated time

`?now=2026-12-21T07:10` fixes the app clock to that local time (useful for testing mode boundaries without `?seed=demo`).
