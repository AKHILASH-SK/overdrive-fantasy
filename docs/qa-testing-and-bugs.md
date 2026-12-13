# OverDrive Fantasy — QA Testing & Bug Report (Checkpoint 1: Tasks 1–10 + Bug-Fix Verification)

> **Scope:** End-to-end verification of Tasks 1 through 10 (`http://localhost:5173` client, Express + MongoDB Atlas server on port `5000`), followed by re-verification after Code0's bug-fix pass.  
> **Status:** All **9 reported Critical & Medium bugs** are **FIXED & VERIFIED** with before/after visual and code/logic proof.

---

## 1. Workflows Tested & Verified

| # | Workflow / Feature | Initial QA | After-Fix QA | Proof / Notes |
|---|---|---|---|---|
| 1 | Auth — Wrong password error & valid email login | **PASS** | **PASS** | Wrong password displays `"Incorrect email or password"`; valid login redirects to `/` (`CSK07`, `1000` coins, server `ok`). See [01-auth-page.png](screenshots/01-auth-page.png), [02-auth-wrong-password.png](screenshots/02-auth-wrong-password.png), [03-home-dashboard.png](screenshots/03-home-dashboard.png). |
| 2 | Session persistence on refresh (`GET /api/auth/me`) | **PASS** | **PASS** | Reloading `/` retains authenticated session via `httpOnly` JWT cookie; `GET /api/auth/me` also validates ObjectIds safely. |
| 3 | Teams & Players (`8` teams × `15` players) + invalid ID | **FAIL** *(server crash)* | **PASS** | `/teams` renders 8 cards; `/teams/:id` renders 15 players. Invalid `/teams/invalid-id` now returns HTTP `400` JSON (`"Invalid team ID"` / UI `"Could not load team"`) without crashing port `5000`. See [06-bug-invalid-team-crash.png](screenshots/06-bug-invalid-team-crash.png) → [20-fix-invalid-team-json.png](screenshots/20-fix-invalid-team-json.png). |
| 4 | Groups — List, invalid join code, create, bot, start league | **PASS** | **PASS** | Invalid code `"ZZZZZZ"` returns `404` (`"No group with that code"`). Migrated group `CSK07` displays all 4 teams cleanly. Created `"QA Test League"` & `"QA Fix Verify"` with `Bot 1` and started leagues. See [07-groups-list.png](screenshots/07-groups-list.png), [08-groups-invalid-code.png](screenshots/08-groups-invalid-code.png), [09-group-csk07-migrated.png](screenshots/09-group-csk07-migrated.png), [10-group-started-qa.png](screenshots/10-group-started-qa.png). |
| 5 | Squad Customization & Playing XI | **PASS** *(validation gaps)* | **PASS** | Removing wicketkeeper shows `"needs a wicketkeeper"`; boosts persist across reload; duplicate `playerId` boosts rejected server-side (`400`); UI caps boosts at `min(10, 99 - skillRating)`. See [11-squad-wk-warning.png](screenshots/11-squad-wk-warning.png), [12-squad-customized.png](screenshots/12-squad-customized.png). |
| 6 | Fixtures Generation | **PASS** | **PASS** | Single-leg generation created fixtures cleanly. See [13-fixtures-list.png](screenshots/13-fixtures-list.png). |
| 7 | Fantasy Team Builder (`/fantasy`) & `FixtureDetail` link | **FAIL** *(link hidden)* | **PASS** | `"Set your fantasy team"` and `"Edit your fantasy team"` now appear properly on `FixtureDetail`. `/fantasy` shows actual team names in `SIDE` and locks played matches with a clear banner. See [14-bug-missing-fantasy-link.png](screenshots/14-bug-missing-fantasy-link.png) → [25-fix-set-fantasy-link-visible.png](screenshots/25-fix-set-fantasy-link-visible.png), [26-fix-edit-and-play-visible.png](screenshots/26-fix-edit-and-play-visible.png), [24-fix-fantasy-locked-team-names.png](screenshots/24-fix-fantasy-locked-team-names.png). |
| 8 | Match Simulator, Fantasy Scoring & Two-Result System | **FAIL** *(simulator bugs)* | **PASS** | Played fixtures show scoreboard + Fantasy Duel (`97/6 — 108/6`, `348 — 439`; `70/9 — 78/8`, `438.5 — 342.5`). Both innings now share `pitch.adjust`, and 50/50 simulated matches record exact bowler `runsConceded`. See [16-fixture-result-fantasy-duel.png](screenshots/16-fixture-result-fantasy-duel.png), [27-fix-qa-verify-played-result.png](screenshots/27-fix-qa-verify-played-result.png). |
| 9 | Responsive Mobile Layout (`390×844`) & 404 Fallback | **FAIL** | **PASS** | Stats tables scroll inside `.table-scroll` within `.card` at `390px`; `/nonexistent-route` renders `"Page not found"` + `"Return home"`; `favicon.ico` 404 is resolved (`0` console errors on Home). See [21-fix-unknown-route-404.png](screenshots/21-fix-unknown-route-404.png), [23-fix-mobile-table-scroll.png](screenshots/23-fix-mobile-table-scroll.png). |

---

## 2. API, Logic & Scoring Verification Summary

* **Live Fantasy Duel Math Audit (`QA Test League`):**
  * `Suhail Deshmukh (C)`: 36 runs, 4 fours, 1 six → `(36 + 4 + 2) × 2 = 84 pts` (verified).
  * `Vikram Khanna (VC)`: 2 runs, 1 wicket, 1 run-out → `(2 + 25 + 10) × 1.5 = 55.5 pts` (verified).
  * `Manav Joshi`: 0 runs (1 ball, out = duck `-2`), 2 wickets (`50`) → `48 pts` (verified).
  * `Varun Chauhan`: 0 runs (1 ball, out = duck `-2`) → `-2 pts` (verified).
  * Team totals: CSK07 = `438.5 pts` (sum of 11 picks verified); Bot 1 = `342.5 pts` (verified).
* **Pure Logic Checks (`server/src/config/fantasyScoring.js` & `server/src/utils/matchSimulator.js`):**
  * `calculatePlayerPoints`: verified non-out `0` = `0 pts`, out `0` = `-2 pts`, `102` runs (`10×4s`, `3×6s`) = `134 pts` (`100` milestone without stacking `50`).
  * `simulateMatch` across **50 simulated matches** (equal `75`-skill XIs):
    * **Before fix:** `18 / 50` matches had `sum(bowler runsConceded) !== opponent runs scored`; *Batting paradise* averaged Home `100.7` vs. Away `90.7`; *Bowler's delight* averaged Home `81.4` vs. Away `96.4`.
    * **After fix:** **`0 / 50`** mismatches (`50/50` exact match!); *Batting paradise* averaged Home `96.2` vs. Away `96.0`.

---

## 3. Bug Tracker (Before & After Proof)

### Critical Bugs

#### Bug #1 — `isFixtureManager` always `false` on `GET /api/groups/:id/fixtures/:fixtureId` — **FIXED & VERIFIED**
* **Where:** [server/src/routes/groups.js](file:///c:/Users/akhil/OverDrive/server/src/routes/groups.js#L519-L559)
* **Root Cause:** `group.populate("members.user")` ran *before* `String(homeMember.user) === String(req.userId)`, so `homeMember.user` was a populated object instead of an ID, hiding `"Set your fantasy team"` on `FixtureDetail`.
* **Fix Applied:** Extracts `homeUserId = homeMember?.user?._id || homeMember?.user` (and `awayUserId`) before ID comparisons.
* **Before:** ![Before — Missing Fantasy Link](screenshots/14-bug-missing-fantasy-link.png)
* **After (Verified in Chrome):** `"Set your fantasy team"` and `"Edit your fantasy team"` + `"Play match"` render cleanly on `QA Fix Verify`:
  ![After — Set Fantasy Link Visible](screenshots/25-fix-set-fantasy-link-visible.png)
  ![After — Edit Fantasy & Play Match Visible](screenshots/26-fix-edit-and-play-visible.png)

---

#### Bug #2 — Unhandled Mongoose `CastError` on `/api/teams/:id` crashed the backend server — **FIXED & VERIFIED**
* **Where:** [server/src/routes/teams.js](file:///c:/Users/akhil/OverDrive/server/src/routes/teams.js#L13-L33), [server/src/routes/auth.js](file:///c:/Users/akhil/OverDrive/server/src/routes/auth.js#L126-L140)
* **Root Cause:** `GET /api/teams/:id` and `GET /api/auth/me` lacked `mongoose.isValidObjectId` checks and `try/catch`, causing `/teams/invalid-id` to crash `localhost:5000`.
* **Fix Applied:** Added `mongoose.isValidObjectId` validation (`400` JSON) and `try/catch` (`500` JSON) in both routes.
* **Before (`ERR_CONNECTION_REFUSED` crash):** ![Before — Invalid Team Crash](screenshots/06-bug-invalid-team-crash.png)
* **After (Verified in Chrome):** `/teams/invalid-id` returned HTTP `400` cleanly, UI showed `"Could not load team"`, and navigating back to `/` confirmed `Server status: ok`:
  ![After — Invalid Team Clean Error](screenshots/20-fix-invalid-team-json.png)

---

#### Bug #3 — Match simulator negated pitch condition for the Away innings — **FIXED & VERIFIED**
* **Where:** [server/src/utils/matchSimulator.js](file:///c:/Users/akhil/OverDrive/server/src/utils/matchSimulator.js#L177-L178)
* **Root Cause:** Passed `-pitch.adjust` for the Away innings, inverting `"Batting paradise"` and `"Bowler's delight"` between innings.
* **Fix Applied & Verified:** Both innings now pass `pitch.adjust`; 50-match verification confirmed balanced *Batting paradise* averages (`96.2` Home vs. `96.0` Away).

---

#### Bug #4 — Match simulator dropped bowling stats on an all-out partial over — **FIXED & VERIFIED**
* **Where:** [server/src/utils/matchSimulator.js](file:///c:/Users/akhil/OverDrive/server/src/utils/matchSimulator.js#L104-L160)
* **Root Cause:** `break oversLoop` on the 10th wicket skipped `oversBowled`, `runsConceded`, and `maidens` updates (`18/50` simulated matches mismatched).
* **Fix Applied & Verified:** Tracks `ballsBowled` per over, breaks out of the inner ball loop on the 10th wicket, records `oversBowled += ballsBowled / 6` and `runsConceded += overRuns`, then exits `oversLoop`. Re-running 50 matches produced **`0/50` mismatches**.

---

### Medium Bugs (UI, Routing & Validation)

#### Bug #5 — Stats tables overflowed horizontally on mobile (`390×844`) — **FIXED & VERIFIED**
* **Where:** [client/src/pages/FixtureDetail.jsx](file:///c:/Users/akhil/OverDrive/client/src/pages/FixtureDetail.jsx#L99-L138), [client/src/pages/FantasyPick.jsx](file:///c:/Users/akhil/OverDrive/client/src/pages/FantasyPick.jsx#L113-L177), [client/src/theme.css](file:///c:/Users/akhil/OverDrive/client/src/theme.css#L216-L230)
* **Before:** ![Before — Mobile Table Overflow](screenshots/18-bug-mobile-table-overflow.png)
* **After (Verified at `390×844`):** `.table-scroll` wraps tables with horizontal scrolling and mobile `.card` padding fits cleanly inside `390px`:
  ![After — Mobile Table Scroll](screenshots/23-fix-mobile-table-scroll.png)

---

#### Bug #6 — Refreshing a played `FixtureDetail` replayed commentary from ball 0 — **FIXED & VERIFIED**
* **Where:** [client/src/pages/FixtureDetail.jsx](file:///c:/Users/akhil/OverDrive/client/src/pages/FixtureDetail.jsx#L11-L58)
* **Before:** ![Before — Refresh Replays Commentary](screenshots/17-bug-refresh-replays-commentary.png)
* **After (Verified in Chrome):** Added `animateCommentary` state triggered only right after `playFixture()`; reloading an already-played fixture displays full results immediately:
  ![After — Played Fixture Immediate Load](screenshots/22-fix-played-immediate-load.png)

---

#### Bug #7 — Unknown routes rendered a blank dark screen — **FIXED & VERIFIED**
* **Where:** [client/src/App.jsx](file:///c:/Users/akhil/OverDrive/client/src/App.jsx#L135-L146)
* **Before:** ![Before — Blank 404](screenshots/19-bug-unknown-route-blank.png)
* **After (Verified in Chrome):** `/nonexistent-route` renders `"Page not found"` with a `"Return home"` link:
  ![After — Page Not Found Card](screenshots/21-fix-unknown-route-404.png)

---

#### Bug #8 — Duplicate `playerId` boosts & wasted boosts past `99` — **FIXED & CODE-VERIFIED**
* **Where:** [server/src/routes/groups.js](file:///c:/Users/akhil/OverDrive/server/src/routes/groups.js#L321-L330), [client/src/pages/SquadSetup.jsx](file:///c:/Users/akhil/OverDrive/client/src/pages/SquadSetup.jsx#L49-L51)
* **Fix Applied & Verified:** `boostedPlayerIds` Set rejects duplicate `playerId` boosts with `400` (`"A player can only be boosted once"`); `SquadSetup.jsx` caps each player's boost at `Math.min(10, 99 - player.skillRating)`.

---

#### Bug #9 — `FantasyPick` missing played-match lock & team names in `Side` — **FIXED & VERIFIED**
* **Where:** [server/src/routes/groups.js](file:///c:/Users/akhil/OverDrive/server/src/routes/groups.js#L711-L725), [client/src/pages/FantasyPick.jsx](file:///c:/Users/akhil/OverDrive/client/src/pages/FantasyPick.jsx#L96-L184)
* **After (Verified in Chrome):** `SIDE` shows actual team names (`Shadow Strikers`, `Crimson Falcons`), played matches show `"This match has been played. Fantasy picks are locked."`, all edit buttons are disabled, and `"Save pick"` is hidden:
  ![After — Locked Fantasy Pick with Team Names](screenshots/24-fix-fantasy-locked-team-names.png)

---

### Remaining Minor / Polish & Environment Notes
* **Google OAuth origin `403` in console:** `[GSI_LOGGER]: The given origin is not allowed for the given client ID.` — resolved in Google Cloud Console by adding `http://localhost:5173` to **Authorized JavaScript origins** for the OAuth Client ID.
* **Partial-over `oversBowled` display format:** If a 10th wicket falls mid-over (e.g., 2 balls into an over), `ballsBowled / 6` produces a repeating decimal like `1.3333333333333333` in the `O` column unless formatted (e.g., cricket `overs.balls` notation or rounded).
* **Default Playing XI batting order:** `defaultXI` sorts all 15 players purely by `skillRating` descending, which can place high-rated bowlers at `#2`/`#3` ahead of batters.
* **Favicon `404`:** **FIXED & VERIFIED** — `0` console errors on Home load after linking favicon in `client/public/` and `client/index.html`.
