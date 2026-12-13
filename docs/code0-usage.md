# OverDrive Fantasy — Code0 AI Development Usage Log

> **Tool Used:** Code0 VS Code Extension (`frigga.code0`)  
> **Project:** OverDrive Fantasy (MERN Stack — MongoDB, Express.js, React, Node.js)  
> **Verification Approach:** After Code0 planned and implemented each phase, every workflow was independently verified via live Chrome testing (`http://localhost:5173`), DevTools console/network inspection, MongoDB data checks, and standalone simulation/scoring scripts.

---

## Activity 1 — MERN Project Scaffold, JWT Cookie Auth & Post-Login Bug Fixes (Tasks 1–2)

* **How Code0 helped:**
  * Planned and scaffolded the initial monorepo (`client/` using Vite + React and `server/` using Express + Mongoose + MongoDB Atlas) with a reusable dark-neon CSS theme (`client/src/theme.css`) and `GET /api/health`.
  * Implemented dual authentication (`POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/google`, `GET /api/auth/me`, `POST /api/auth/complete-profile`, `POST /api/auth/logout`) using `bcryptjs`, `httpOnly` JWT cookies (`sendAuthCookie.js`), and `CompleteProfile` username gating.
  * Diagnosed and fixed two early auth regressions during development: logout failing to redirect / missing `coins` in auth responses (commit `a230c8c`) and `googleId` sparse-index/signup failing for accounts after the first (commit `1557f79`).
* **What was independently verified:**
  * Tested invalid password login on `/auth` (confirmed `"Incorrect email or password"` error state), valid login (`akhilash.sk@gmail.com`), `GET /api/auth/me` session persistence across full browser reloads, and Home dashboard rendering (`Welcome, CSK07`, `Coins: 1000`, `Server status: ok`).
  * Inspected console/network logs, spotting a missing `favicon.ico` (`404`) and the Google OAuth origin `403` (`http://localhost:5173` requiring authorization in Google Cloud Console).
* **Final outcome:**
  * Email/password authentication, cookie-backed session persistence, and route guarding (`guest`, `auth`, `profile`) work reliably end-to-end.

| Auth Page | Wrong Password Validation | Home Dashboard (Session Persisted) |
|---|---|---|
| ![Auth Page](screenshots/01-auth-page.png) | ![Wrong Password Error](screenshots/02-auth-wrong-password.png) | ![Home Dashboard](screenshots/03-home-dashboard.png) |

---

## Activity 2 — Teams Seeding, Group Leagues & Squad Customization (Tasks 3–5)

* **How Code0 helped:**
  * Generated a reproducible deterministic seed (`server/src/data/leagueData.js` using a `mulberry32` PRNG + `server/src/seed/seed.js`) creating 8 original teams and 120 players with roles, skill ratings, form, and credit prices.
  * Built group creation, 6-character invite codes, bot addition (`Bot 1..N`), and randomized team assignment on league start (`server/src/routes/groups.js`).
  * Implemented per-group squad boosts (`0–10` per player, `≤ 100` total, capped at `99` effective skill without mutating shared `Player` records) and 11-player Playing XI selection with wicketkeeper enforcement (`SquadSetup.jsx`, `server/src/utils/squad.js`).
* **What was independently verified:**
  * Verified all 8 teams and 15-player tables in Chrome (`/teams`, `/teams/:id`), invalid join code error handling (`"ZZZZZZ"` → `404`, `"No group with that code"`), solo + bot group start (`QA Test League`), wicketkeeper warning on `SquadSetup`, `+10` boost cap, and database persistence across page reload.
  * Probing `/teams/invalid-id` in Chrome uncovered an unhandled Mongoose `CastError` crash in `GET /api/teams/:id` (`server/src/routes/teams.js`) and missing duplicate-`playerId` boost validation in `POST /api/groups/:id/squad`.
* **Final outcome:**
  * Teams, Groups, and Squad Customization work cleanly, and the malformed-ID crash was resolved in Activity 5.

| 8 Seeded Teams | 15-Player Squad Table | Customized Squad & Playing XI |
|---|---|---|
| ![Teams Grid](screenshots/04-teams-grid.png) | ![Team Detail](screenshots/05-team-detail.png) | ![Squad Customized](screenshots/12-squad-customized.png) |

---

## Activity 3 — Round-Robin Fixtures, Match Simulator & Member `_id` Migration Fix (Tasks 6–8)

* **How Code0 helped:**
  * Added single/double-leg round-robin fixture generation (`server/src/utils/fixtures.js`) and built a 10-overs-per-side ball-by-ball match simulator (`server/src/utils/matchSimulator.js`) with pitch conditions, dismissal types (`bowled`, `caught`, `run out`, `stumped`), progressive commentary, and per-player match stats.
  * When testing an earlier group (`CSK07`) failed with `"Fixture members not found"` and blank team names, Code0 inspected the raw MongoDB documents, identified that pre-Task-6 group member subdocuments lacked persisted `_id`s, and wrote a reproducible migration script (`server/src/scripts/backfillMemberIds.js`, commit `bea2192`) using `.lean()` to backfill stable `_id`s and clear corrupted fixtures.
* **What was independently verified:**
  * Opened migrated group `CSK07` in Chrome and confirmed all 4 members and assigned teams display properly (`Royal Cobras`, `Northern Lights`, `Iron Wolves`, `Thunder Riders`) with `"Generate fixtures"` working cleanly.
  * Ran a 50-match verification script directly against `simulateMatch`, which exposed two simulation bugs: negated `pitch.adjust` on the Away innings and dropped bowler `runsConceded`/`oversBowled` on all-out partial overs (`18/50` mismatches before fix).
* **Final outcome:**
  * Both the member `_id` migration and the simulator fairness/accounting fixes (verified in Activity 5) produced `0/50` stat mismatches across 50 simulated matches.

| Migrated Group `CSK07` | Generated Fixtures List |
|---|---|
| ![Migrated Group CSK07](screenshots/09-group-csk07-migrated.png) | ![Fixtures List](screenshots/13-fixtures-list.png) |

---

## Activity 4 — Fantasy Team Builder, Scoring Engine & Two-Result System (Tasks 9–10)

* **How Code0 helped:**
  * Built the per-fixture 22-player pool fantasy builder (`FantasyPick.jsx`, `server/src/utils/fantasy.js`) enforcing 11 unique players, `≤ 100` credits, `2x` Captain / `1.5x` Vice-Captain multipliers, bot auto-picks (`defaultFantasyPick`), hidden opponent picks until match play, and a match-play readiness gate.
  * Implemented centralized scoring rules (`server/src/config/fantasyScoring.js`), added dismissal `out` tracking in `matchSimulator.js` for accurate duck (`-2`) penalties, and built the independent Team Result (`2/1/0`) + Fantasy Duel (`2/1/0`) display in `FixtureDetail.jsx`.
* **What was independently verified:**
  * Verified `calculatePlayerPoints` edge cases (`out: false` at `0` runs = `0` pts; `out: true` at `0` runs = `-2` pts; `102` runs = `100`-run bonus without stacking `50`) and manually audited every player's points in a live simulated fixture (`70/9 — 78/8` vs. Fantasy Duel `438.5 — 342.5`, `Team result points: 0-2 · Fantasy duel points: 2-0`) — confirming exact math and that the two results can disagree as designed.
  * Live Chrome testing also caught that `group.populate("members.user")` broke `isFixtureManager` on `FixtureDetail`, hiding `"Set your fantasy team"`, alongside mobile table overflow and commentary replay on refresh.
* **Final outcome:**
  * Fantasy scoring math and two-result logic are exact, and all discovered UI/API regressions were resolved and re-verified in Activity 5.

| Fantasy XI Builder (100 Credits, C/VC) | Match Scorecard & Two-Result Fantasy Duel |
|---|---|
| ![Fantasy Pick XI](screenshots/15-fantasy-pick-xi.png) | ![Fixture Result & Fantasy Duel](screenshots/16-fixture-result-fantasy-duel.png) |

---

## Activity 5 — QA Bug-Fix Sprint & Regression Verification (Post-Task 10)

* **How Code0 helped:**
  * Fixed all 9 Critical & Medium bugs reported from Checkpoint 1 QA across both backend and frontend:
    * `server/src/routes/groups.js`: extracted `member.user?._id || member.user` after `populate()`, rejected duplicate `playerId` boosts, and added `played` + team names to the fantasy-pick pool endpoint.
    * `server/src/routes/teams.js` & `auth.js`: added `mongoose.isValidObjectId` checks and `try/catch` error handling.
    * `server/src/utils/matchSimulator.js`: applied identical `pitch.adjust` to both innings and accounted for partial-over `ballsBowled`/`runsConceded` when the 10th wicket ends an innings.
    * `client/`: fixed `SquadSetup.jsx` `99`-skill boost cap, `FixtureDetail.jsx` commentary animation trigger + duplicate pitch heading removal, `theme.css` `.table-scroll` & `390px` mobile padding, `FantasyPick.jsx` locked-state + team names, `App.jsx` 404 fallback route, and `favicon` asset.
* **What was independently verified:**
  * Re-ran the 50-match `simulateMatch` verification script: **`0 / 50`** bowler `runsConceded` mismatches (down from `18 / 50`) and symmetric *Batting paradise* scoring (`96.2` Home vs. `96.0` Away).
  * Re-tested every fixed flow live in Chrome (`http://localhost:5173`): `/teams/invalid-id` returned `400` without crashing port `5000`; `/nonexistent-route` rendered `"Page not found"`; `QA Fix Verify` unplayed `FixtureDetail` displayed `"Set your fantasy team"` → `"Edit your fantasy team"` + `"Play match"` and completed a full match (`97/6 — 108/6`, Fantasy Duel `348 — 439`); `390×844` mobile layout scrolled cleanly inside `.card`; played `/fantasy` showed actual team names and locked state; Home console had `0` errors.
* **Final outcome:**
  * All 9 Critical & Medium QA issues are resolved and visually verified with before/after proof in [qa-testing-and-bugs.md](qa-testing-and-bugs.md).

| Before: Missing Fantasy Link | After: Set Fantasy Team Button Restored |
|---|---|
| ![Missing Fantasy Link](screenshots/14-bug-missing-fantasy-link.png) | ![Set Fantasy Link Visible](screenshots/25-fix-set-fantasy-link-visible.png) |

| Before: Invalid Team ID Crash | After: Clean JSON Error (Server Alive) |
|---|---|
| ![Invalid Team Crash](screenshots/06-bug-invalid-team-crash.png) | ![Invalid Team JSON Error](screenshots/20-fix-invalid-team-json.png) |

| Before: Mobile Table Overflow (`390px`) | After: Contained `.table-scroll` (`390px`) |
|---|---|
| ![Mobile Table Overflow](screenshots/18-bug-mobile-table-overflow.png) | ![Mobile Table Scroll](screenshots/23-fix-mobile-table-scroll.png) |

---

## Activity 6 — League Standings, Playoffs & Champion, and Transactional Coin Contests

* **How Code0 helped:**
  * Built `GET /api/groups/:id/standings` and `Standings.jsx` aggregating played league fixtures into ranked **Team**, **Fantasy**, and **Overall** tables with multi-level tie-breakers.
  * Added playoff qualification and knockout brackets (`stage: "league" | "semifinal" | "final"`, `Playoffs.jsx`), automatically keeping knockout fixtures out of regular-season standings and resolving tied knockouts by seed.
  * Implemented an atomic coin economy: UTC daily 100-coin claims (capped at 1000), a one-time zero-balance 100-coin bailout, and optional 1–100 coin fantasy-duel contests using MongoDB transactions (`session.withTransaction`) for dual-manager escrow and settlement.
* **What was independently verified:**
  * Verified in Chrome across `Home`, `CSK07`, and `QA Test League`: disabled daily claim at `1000` coins, `"Qualification pending"` gate before fixtures exist, accurate 3-table Standings on both desktop and `390×844` mobile, no coin contests offered against bots, full Playoff Final simulation, `🏆 League champion` reveal, and unaltered regular-season Standings afterward (`0` console/network errors).
  * Audited `server/src/routes/groups.js` and uncovered a semifinal-to-final seed propagation bug (`Math.min` instead of the winner's actual seed), alphabetical bracket ordering, and missing playoff stage badges in `Fixtures.jsx`. Code0 then resolved all three in a final polish & testing pass (`server/src/utils/playoffs.js`, `Fixtures.jsx`, and `server/test/core.test.js`), which was verified via `cd server && npm test` (**8/8 unit tests passing** offline), `cd client && npm run build` (**55 modules**, clean build), and live Chrome verification of the `FINAL` stage badge.
* **Final outcome:**
  * Standings, Playoffs & Champion reveal, Coin/Contest controls, stage badges, and offline unit tests are all verified and passing.

| Home Coins & Daily Claim | League Standings (Desktop) |
|---|---|
| ![Home Coins & Daily Claim](screenshots/28-home-coins-daily-claim.png) | ![League Standings](screenshots/31-standings-desktop.png) |

| Playoffs & League Champion | Fixtures `FINAL` Stage Badge |
|---|---|
| ![Playoffs Champion](screenshots/35-playoffs-champion.png) | ![Fixtures Final Badge](screenshots/36-fix-fixtures-final-badge.png) |
