# OverDrive Fantasy — QA Testing & Bug Report (Checkpoint 1: Tasks 1–10 + Bug-Fix Verification)

> **Scope:** End-to-end verification of Tasks 1 through 10 (`http://localhost:5173` client, Express + MongoDB Atlas server on port `5000`), followed by re-verification after Code0's bug-fix pass.  
> **Status:** All **9 reported Critical & Medium bugs** are **FIXED & VERIFIED** with before/after visual and code/logic proof.

---

## 1. Workflows Tested & Verified

| # | Workflow / Feature | Initial QA | After-Fix QA | Notes |
|---|---|---|---|---|
| 1 | Auth — Wrong password error & valid email login | **PASS** | **PASS** | Wrong password displays `"Incorrect email or password"`; valid login redirects to `/` (`CSK07`, `1000` coins, server `ok`). |
| 2 | Session persistence on refresh (`GET /api/auth/me`) | **PASS** | **PASS** | Reloading `/` retains authenticated session via `httpOnly` JWT cookie; `GET /api/auth/me` also validates ObjectIds safely. |
| 3 | Teams & Players (`8` teams × `15` players) + invalid ID | **FAIL** *(server crash)* | **PASS** | `/teams` renders 8 cards; `/teams/:id` renders 15 players. Invalid `/teams/invalid-id` now returns HTTP `400` JSON (`"Invalid team ID"` / UI `"Could not load team"`) without crashing port `5000`. |
| 4 | Groups — List, invalid join code, create, bot, start league | **PASS** | **PASS** | Invalid code `"ZZZZZZ"` returns `404` (`"No group with that code"`). Migrated group `CSK07` displays all 4 teams cleanly. Created `"QA Test League"` & `"QA Fix Verify"` with `Bot 1` and started leagues. |
| 5 | Squad Customization & Playing XI | **PASS** *(validation gaps)* | **PASS** | Removing wicketkeeper shows `"needs a wicketkeeper"`; boosts persist across reload; duplicate `playerId` boosts rejected server-side (`400`); UI caps boosts at `min(10, 99 - skillRating)`. |
| 6 | Fixtures Generation | **PASS** | **PASS** | Single-leg generation created fixtures cleanly. |
| 7 | Fantasy Team Builder (`/fantasy`) & `FixtureDetail` link | **FAIL** *(link hidden)* | **PASS** | `"Set your fantasy team"` and `"Edit your fantasy team"` now appear properly on `FixtureDetail`. `/fantasy` shows actual team names in `SIDE` and locks played matches with a clear banner. |
| 8 | Match Simulator, Fantasy Scoring & Two-Result System | **FAIL** *(simulator bugs)* | **PASS** | Played fixtures show scoreboard + Fantasy Duel (`97/6 — 108/6`, `348 — 439`; `70/9 — 78/8`, `438.5 — 342.5`). Both innings now share `pitch.adjust`, and 50/50 simulated matches record exact bowler `runsConceded`. |
| 9 | Responsive Mobile Layout (`390×844`) & 404 Fallback | **FAIL** | **PASS** | Stats tables scroll inside `.table-scroll` within `.card` at `390px`; `/nonexistent-route` renders `"Page not found"` + `"Return home"`; `favicon.ico` 404 is resolved (`0` console errors on Home). |

### Checkpoint 1 Inline Screenshot Proof (Passing Workflows)

| Auth Page | Wrong Password Error | Home Dashboard |
|---|---|---|
| ![Auth Page](screenshots/01-auth-page.png) | ![Wrong Password](screenshots/02-auth-wrong-password.png) | ![Home Dashboard](screenshots/03-home-dashboard.png) |

| Teams Grid | Team Detail (15 Players) | Groups List |
|---|---|---|
| ![Teams Grid](screenshots/04-teams-grid.png) | ![Team Detail](screenshots/05-team-detail.png) | ![Groups List](screenshots/07-groups-list.png) |

| Invalid Invite Code Error | Migrated Group `CSK07` | Started Group (`QA Test League`) |
|---|---|---|
| ![Invalid Join Code](screenshots/08-groups-invalid-code.png) | ![CSK07 Migrated](screenshots/09-group-csk07-migrated.png) | ![Started Group](screenshots/10-group-started-qa.png) |

| Wicketkeeper Warning | Customized Squad & Boosts | Fixtures List |
|---|---|---|
| ![WK Warning](screenshots/11-squad-wk-warning.png) | ![Customized Squad](screenshots/12-squad-customized.png) | ![Fixtures List](screenshots/13-fixtures-list.png) |

| Fantasy Pick XI | Played Match & Fantasy Duel | `QA Fix Verify` Played Result |
|---|---|---|
| ![Fantasy Pick](screenshots/15-fantasy-pick-xi.png) | ![Fixture Result](screenshots/16-fixture-result-fantasy-duel.png) | ![QA Fix Verify Result](screenshots/27-fix-qa-verify-played-result.png) |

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

---

## 4. Checkpoint 2 QA — Standings, Playoffs & Coins/Contests

> **Scope:** Live Chrome verification of the three newly built phases (`Standings`, `Playoffs & Champion`, `Coins & Contests`) on `http://localhost:5173`, plus code audit of bracket advancement, MongoDB transactions, and edge cases.

### Workflows Tested & Verified Live in Chrome

| # | Workflow / Feature | Result | Notes |
|---|---|---|---|
| 10 | Home Coins & Daily Claim Cap (`/`) | **PASS** | Displays `Coins: 1000`; `"Claim daily 100 coins"` is disabled at the `1000` cap, and the one-time bailout button is hidden when balance > `0`. |
| 11 | GroupDetail Navigation Links | **PASS** | `QA Test League` displays `"View fixtures"`, `"View standings"`, and `"Playoffs"`. |
| 12 | League Standings (`/groups/:id/standings`, Desktop & `390×844` Mobile) | **PASS** | Team table (`Bot 1` `1-0-0`, `2 pts`, `78/70`), Fantasy leaderboard (`CSK07` `1-0-0`, `2 pts`, `438.5`), and Overall standings (`2`/`2` overall) match fixture stats exactly; all 3 tables scroll cleanly inside `.card` at `390px`. |
| 13 | Playoff Qualification Gate (`CSK07` unstarted fixtures) | **PASS** | `CSK07` `/playoffs` displays `"Qualification pending"` with `"Generate league fixtures before starting playoffs."`. |
| 14 | 2-Team Playoffs, Final Simulation & Champion Reveal | **PASS** | `QA Test League` qualified Seed 1 (`Bot 1 · Crimson Falcons`) & Seed 2 (`CSK07 · Shadow Strikers`), created the Final, blocked coin contests against a bot opponent, played the Final (`92/2 — 81/8`, Fantasy Duel `174 — 355.5`), crowned `🏆 League champion: Bot 1 · Crimson Falcons`, and left regular-season Standings unaltered (`1` match played). |

* **Console & Network Status (Checkpoint 2):** `0` console errors and `0` failed HTTP `4xx`/`5xx` requests across all tested pages.

### Checkpoint 2 Inline Screenshot Proof

| Home Coins & Daily Claim | `CSK07` Playoffs Pending | `QA Test League` GroupDetail |
|---|---|---|
| ![Home Coins & Daily Claim](screenshots/28-home-coins-daily-claim.png) | ![Playoffs Pending](screenshots/29-playoffs-pending.png) | ![GroupDetail Links](screenshots/30-group-detail-standings-playoffs.png) |

| Standings (Desktop) | Standings (`390×844` Mobile) | Playoffs Qualified Teams |
|---|---|---|
| ![Standings Desktop](screenshots/31-standings-desktop.png) | ![Standings Mobile](screenshots/32-standings-mobile.png) | ![Playoffs Qualified](screenshots/33-playoffs-qualified.png) |

| Playoff Final Bracket | Playoff Champion Reveal |
|---|---|
| ![Playoff Final Bracket](screenshots/34-playoffs-final-bracket.png) | ![Playoff Champion](screenshots/35-playoffs-champion.png) |

---

### New Issues Found in Checkpoint 2 Code Audit (To Fix / Note)

#### Bug #10 (High — Logic Bug) — Semifinal-to-Final seed propagation — **FIXED & VERIFIED**
* **Where:** [server/src/utils/playoffs.js](file:///c:/Users/akhil/OverDrive/server/src/utils/playoffs.js#L44-L49), [server/src/routes/groups.js](file:///c:/Users/akhil/OverDrive/server/src/routes/groups.js#L1209-L1217)
* **Root Cause:** When two semifinals finished in a `5+` member group, the Final previously assigned `Math.min(first.homeSeed, first.awaySeed)`, giving an upset winner the loser's higher seed.
* **Fix & Verification:** Added `knockoutWinnerSeed(fixture)` in `server/src/utils/playoffs.js`, used it in `groups.js`, and verified via unit test #8 in `server/test/core.test.js` (`npm test` passing).

#### Bug #11 (Minor — UI Ordering) — Playoff bracket sort order — **FIXED & VERIFIED**
* **Where:** [server/src/routes/groups.js](file:///c:/Users/akhil/OverDrive/server/src/routes/groups.js#L740-L744)
* **Fix & Verification:** Replaced alphabetical `stage: 1` sort with explicit ordering placing semifinals (`0`) before the final (`1`), sorted by `homeSeed`.

#### Bug #12 (Minor — UX) — `/groups/:id/fixtures` playoff stage badge — **FIXED & VERIFIED**
* **Where:** [server/src/routes/groups.js](file:///c:/Users/akhil/OverDrive/server/src/routes/groups.js), [client/src/pages/Fixtures.jsx](file:///c:/Users/akhil/OverDrive/client/src/pages/Fixtures.jsx#L38-L42)
* **Fix & Verification:** Added `stage` to `GET /:id/fixtures` and rendered a `.fixture-stage-badge` pill (`Semifinal` / `Final`) in `Fixtures.jsx`. Verified live in Chrome with `0` console errors:
  ![After — Fixtures Final Stage Badge](screenshots/36-fix-fixtures-final-badge.png)

---

## 5. Automated Tests & Production Build Verification

* **Server Unit Tests (`cd server && npm test` via `node --test`):**
  * **8 / 8 passed, 0 failed** (`server/test/core.test.js`, offline without MongoDB):
    1. `match simulator returns consistent team and player results`
    2. `fantasy scoring includes batting, milestones, duck, and fielding`
    3. `fantasy total applies captain and vice-captain multipliers`
    4. `default fantasy pick respects XI size and credit budget`
    5. `round robin generates each pair once or twice with reversed second leg`
    6. `default XI includes the best keeper when needed`
    7. `playoff standings use points, run difference, and runs scored; ignore unplayed fixtures`
    8. `playoff tie-break advances the higher seed and winner seed follows actual winner`
* **Client Production Build (`cd client && npm run build` via `vite build`):**
  * **Passed** — `55 modules transformed`, compiled cleanly with `0` errors.

---

## 6. Known Limitations

1. **Google OAuth origin setup:** Email/password auth is verified end-to-end; Google Sign-In requires registering `http://localhost:5173` under Authorized JavaScript origins in Google Cloud Console for the configured `GOOGLE_CLIENT_ID` (and adding friends as test users while in Testing status).
2. **2-human Coin Contest & 5+ team Semifinals live UI coverage:** Atomic `session.withTransaction` escrow/settlement (`POST /:id/fixtures/:fixtureId/coin-contest`) and `5+` team semifinal brackets are verified via code inspection and offline unit tests (`npm test`), whereas live Chrome walkthroughs focused on solo+bot leagues (`2`-team Final) and `1000`-coin daily-claim cap behavior.
3. **MongoDB replica-set requirement for coin contests:** Coin contest acceptance/settlement uses MongoDB multi-document transactions (`session.withTransaction`), which require MongoDB Atlas or a replica-set MongoDB instance.
4. **In-progress league squad edits & player form:** `POST /api/groups/:id/squad` remains editable after `fixturesGenerated` is true, and base `Player.form` is seeded statically rather than dynamically updated after each simulated match.
5. **Partial-over `oversBowled` display format:** When an innings ends all-out mid-over, `oversBowled` is stored as `ballsBowled / 6` (which renders as a decimal rather than cricket `overs.balls` notation).
6. **Deferred enhancements:** Spectator betting, a dedicated coin transaction history screen, tournament-wide batting/bowling leaderboards, and password reset / login rate-limiting were scoped out for the 72-hour sprint.

