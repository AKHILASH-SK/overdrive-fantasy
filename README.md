# OverDrive Fantasy

A full-stack **MERN** social fantasy cricket league web application where friends form private leagues, customize 15-player squads, simulate 10-overs-per-side matches, compete in dual **Team + Fantasy** standings, battle in optional coin-staked duels, and crown a playoff champion — using virtual coins only (no real money, and 100% original fictional teams and players).

> **Problem Solved:** Most fantasy cricket platforms revolve around real-money contests tied to live professional schedules, leaving friend groups with no casual, self-contained way to run a private season together. **OverDrive Fantasy** solves this by pairing a 10-over virtual cricket league with head-to-head fantasy team building, so friends can play an entire season—from squad drafts and match simulations to standings, coin contests, and playoffs—on demand.

**Live Demo:** https://overdrive-fantasy.vercel.app *(Frontend on Vercel)* · [API Health Check](https://overdrive-fantasy-api.onrender.com/api/health) *(Backend on Render — free tier may take ~30s on first cold start)*

**Core User Workflow:**  
`Sign up / Log in` → `Complete Profile` → `Create or Join Group (with optional Bots)` → `Start League (random team assignment)` → `Customize Squad & Playing XI` → `Generate Fixtures` → `Pick Hidden Fantasy XI (C 2x / VC 1.5x) & Optional Coin Stake` → `Simulate 10-Over Match` → `Track Team / Fantasy / Overall Standings` → `Playoffs & League Champion`

---

## Table of Contents
1. [Features & Functionality](#features--functionality)
2. [Technologies Used](#technologies-used)
3. [Application Architecture](#application-architecture)
4. [Setup & Installation](#setup--installation)
5. [Running & Testing the Application](#running--testing-the-application)
6. [Screenshots & Walkthrough](#screenshots--walkthrough)
7. [AI Development Experience (Code0)](#ai-development-experience-code0)
8. [Known Limitations](#known-limitations)

---

## Features & Functionality

* **Dual Authentication & Profile Gating:**
  * Email + password signup/login (`bcryptjs` + `httpOnly` JWT cookie) and Google Sign-In (`@react-oauth/google` + `google-auth-library`) with automatic email-based account linking.
  * Mandatory username setup (`CompleteProfile`) before entering league play and session persistence via `GET /api/auth/me`.
* **8 Original Teams & 120 Seeded Players:**
  * Deterministic seed (`npm run seed`) populates 8 fictional teams and 120 players (`2` wicketkeepers, `5` batters, `4` all-rounders, `4` bowlers per team) with `skillRating`, `form`, and fantasy `price`.
* **Private Groups, Bots & Squad Customization:**
  * Create a group with a unique 6-character invite code, join via code, add computer-controlled bots (`Bot 1..N`) for solo play (`2–8` total members), and randomly assign unique teams when the creator starts the league.
  * Spend up to `100` training points (`0–10` per player, capped at `99` effective skill, isolated per group membership) and pick an 11-player batting order with at least 1 wicketkeeper (with automatic top-skill default XI fallback).
* **Round-Robin Fixtures & 10-Over Match Simulator:**
  * Generate single-leg or double-leg round-robin schedules.
  * Server-side 10-overs-per-side simulation (`matchSimulator.js`) factoring player skill, form, and random pitch conditions (`Batting paradise`, `Balanced pitch`, `Bowler's delight`) with ball-by-ball commentary, progressive UI playback, `"Skip to result"`, and full batting/bowling/fielding scorecards.
* **Fantasy XI Builder & Two-Result Scoring System:**
  * Select 11 players from the combined 22-player match pool within a `100`-credit budget, assigning Captain (`2x` points) and Vice-Captain (`1.5x` points). Picks stay hidden from opponents until the match plays; bots auto-pick optimal value lineups.
  * Centralized scoring rules (`server/src/config/fantasyScoring.js`) compute base points (runs, boundary bonuses, `50`/`100` milestones, `-2` duck penalty on dismissal, wickets, maidens, catches, stumpings, run-outs).
  * Every fixture awards two independent `2/1/0` results: **Team Result** and **Fantasy Duel** (up to 4 overall points).
* **Three-Table Standings & Knockout Playoffs:**
  * Live **Team table**, **Fantasy leaderboard**, and **Overall standings** with run-difference and fantasy-score tie-breakers.
  * Automatic playoff qualification once all league fixtures complete (`2–4` members → Final; `5+` members → `1 vs 4` & `2 vs 3` Semifinals → auto-created Final), higher-seed tie advancement, and Champion banner.
* **Virtual Coins & Opt-In Fantasy Contests:**
  * Daily `100`-coin UTC claim (up to a `1000`-coin cap) and a one-time `100`-coin bailout at zero balance.
  * Optional equal-stake (`1–100` coins) fantasy-duel contests between two human managers using MongoDB transactions (`session.withTransaction`) for atomic escrow, winner payout, or tie refund.

---

## Technologies Used

* **Frontend:** React `18.3`, Vite `5.4`, `react-router-dom` `6.26`, `@react-oauth/google`, custom dark-neon CSS (`client/src/theme.css`)
* **Backend:** Node.js (`v22`), Express `4.19`, Mongoose `8.5`, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `cors`, `google-auth-library`, `dotenv`
* **Database:** MongoDB Atlas
* **Testing & Tooling:** Built-in `node --test` (`server/test/core.test.js`), `nodemon`, **Code0 VS Code Extension** (`frigga.code0`)

---

## Application Architecture

```mermaid
flowchart LR
  User["Browser (React + Vite :5173)"] -->|"fetch + httpOnly JWT cookie"| API["Express API (:5000)"]
  API -->|"Auth & Coins"| AuthRoutes["/api/auth"]
  API -->|"Teams & Squads"| TeamRoutes["/api/teams"]
  API -->|"Groups, Fixtures, Fantasy, Standings, Playoffs"| GroupRoutes["/api/groups"]
  GroupRoutes --> Sim["matchSimulator.js & fantasyScoring.js"]
  GroupRoutes --> PlayoffsUtil["utils/playoffs.js & fantasy.js"]
  AuthRoutes --> DB[("MongoDB Atlas")]
  TeamRoutes --> DB
  GroupRoutes --> DB
```

### Project Structure

```text
OverDrive/
├── client/
│   ├── public/                   # Favicon asset
│   └── src/
│       ├── api/                  # Fetch wrappers (auth, teams, groups, squad, fixtures, fantasy)
│       ├── context/              # AuthContext (session restore & coin refresh)
│       ├── pages/                # AuthPage, CompleteProfile, Home, Teams, TeamDetail,
│       │                         # Groups, GroupDetail, SquadSetup, Fixtures, FixtureDetail,
│       │                         # FantasyPick, Standings, Playoffs
│       ├── App.jsx               # Route guards (guest/auth/profile) & 404 fallback
│       └── theme.css             # Dark-neon theme, animations, responsive .table-scroll
├── server/
│   ├── src/
│   │   ├── config/               # db.js, fantasyScoring.js
│   │   ├── data/                 # Deterministic fictional leagueData.js
│   │   ├── middleware/           # requireAuth JWT cookie middleware
│   │   ├── models/               # User, Team, Player, Group, Fixture schemas
│   │   ├── routes/               # auth.js, teams.js, groups.js
│   │   ├── scripts/              # backfillMemberIds.js migration script
│   │   ├── seed/                 # seed.js (8 teams, 120 players)
│   │   └── utils/                # matchSimulator.js, fantasy.js, fixtures.js, squad.js, playoffs.js
│   └── test/
│       └── core.test.js          # Offline node:test unit tests (8 tests)
└── docs/
    ├── code0-usage.md            # Detailed Code0 AI activity log
    ├── qa-testing-and-bugs.md    # Checkpoint QA reports, bug tracker & verification proof
    └── screenshots/              # Verified UI & before/after bug-fix screenshots
```

---

## Setup & Installation

### Prerequisites
* **Node.js** (v18+ / v22 recommended, required for `node --test`)
* **MongoDB Atlas** URI (replica-set cluster recommended for transactional coin contests)
* *(Optional)* Google OAuth 2.0 Client ID for Google Sign-In

### 1. Clone the repository
```bash
git clone https://github.com/akhilash-sk/overdrive-fantasy.git
cd overdrive-fantasy
```

### 2. Configure and install the server
```bash
cd server
npm install
```
Create `server/.env` (using `server/.env.example` as a template):
```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/overdrive-fantasy
PORT=5000
JWT_SECRET=replace-with-a-long-random-string
CLIENT_URL=http://localhost:5173
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
```
Seed the 8 teams and 120 players into MongoDB:
```bash
npm run seed
```

### 3. Configure and install the client
```bash
cd ../client
npm install
```
Create `client/.env` (using `client/.env.example` as a template):
```env
VITE_API_URL=http://localhost:5000
VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
```

---

## Running & Testing the Application

### Start Backend & Frontend (Development)
Run in two separate terminals:
```bash
# Terminal 1 — Express API (port 5000)
cd server
npm run dev

# Terminal 2 — React + Vite client (port 5173)
cd client
npm run dev
```
Open `http://localhost:5173` in your browser.

### Run Automated Unit Tests & Production Build
```bash
# Offline backend unit tests (8/8 tests passing via node --test, no DB connection required)
cd server
npm test

# Production client bundle check
cd ../client
npm run build
```

---

## Screenshots & Walkthrough

| Auth & Home Dashboard | Groups & Squad Setup |
|---|---|
| ![Home Dashboard](docs/screenshots/28-home-coins-daily-claim.png) | ![Squad Setup](docs/screenshots/12-squad-customized.png) |

| Fantasy XI Picker | Match Scorecard & Fantasy Duel |
|---|---|
| ![Fantasy Pick](docs/screenshots/15-fantasy-pick-xi.png) | ![Fixture Result & Fantasy Duel](docs/screenshots/16-fixture-result-fantasy-duel.png) |

| League Standings (Desktop & Mobile) | Playoffs & League Champion |
|---|---|
| ![League Standings](docs/screenshots/31-standings-desktop.png) | ![Playoffs Champion](docs/screenshots/35-playoffs-champion.png) |

> Full testing evidence—including before/after screenshots of fixed bugs—is documented in [docs/qa-testing-and-bugs.md](docs/qa-testing-and-bugs.md).

---

## AI Development Experience (Code0)

The application was built iteratively in VS Code using the **Code0 VS Code Extension** (`frigga.code0`) across phased plans, followed by independent verification via live Chrome testing, API/DB checks, and automated unit tests. Full details are recorded in [docs/code0-usage.md](docs/code0-usage.md).

### 5 Highlighted Code0 Activities

1. **MERN Scaffold & Cookie-Based Dual Authentication**
   * *How Code0 helped:* Scaffolded the Vite/React + Express/MongoDB architecture and built email/password + Google Sign-In auth with `httpOnly` JWT cookies and `CompleteProfile` gating, plus early bug fixes for logout redirects and duplicate-account signup (`a230c8c`, `1557f79`).
   * *Independently verified:* Tested invalid-password rejection, valid login, page-reload session persistence (`GET /api/auth/me`), and route guards in Chrome.
   * *Outcome:* Reliable authenticated sessions with clear form error handling.

2. **Deterministic Seeding, Private Groups & Squad Customization**
   * *How Code0 helped:* Created the deterministic 8-team / 120-player seed (`leagueData.js`, `seed.js`), group invite codes + bot members, and per-group squad training boosts (`≤ 100` points, capped at `99`) + Playing XI builder (`SquadSetup.jsx`).
   * *Independently verified:* Verified `/teams`, `/teams/:id`, invalid group code `404` handling, wicketkeeper validation warnings, and squad persistence across reloads; probing `/teams/invalid-id` exposed an unhandled `CastError` crash later fixed in Activity 4.
   * *Outcome:* Clean group formation and isolated per-league squad customization.

3. **Match Simulator, Fantasy Scoring & Member `_id` Migration**
   * *How Code0 helped:* Implemented the 10-over ball-by-ball simulator, 22-player Fantasy XI builder (`100` credits, `2x` C / `1.5x` VC), centralized scoring config (`fantasyScoring.js`), and a reproducible migration script (`backfillMemberIds.js`) fixing legacy groups whose members lacked persisted `_id`s.
   * *Independently verified:* Verified migrated group `CSK07`, manually audited every player's fantasy points in a live simulated fixture (`70/9 — 78/8` vs. Fantasy Duel `438.5 — 342.5`), and ran a 50-match statistical script against `simulateMatch`—exposing a negated away-innings pitch adjustment and dropped bowling stats on all-out partial overs.
   * *Outcome:* Exact fantasy scoring math and real-world data migration recovery.

4. **QA Bug-Fix Sprint (9 Critical & Medium Defects Resolved)**
   * *How Code0 helped:* Fixed `isFixtureManager` failing after `group.populate("members.user")`, added `mongoose.isValidObjectId` checks on `/api/teams/:id` and `/api/auth/me`, unified `pitch.adjust` across both innings, recorded partial-over bowling stats on 10th-wicket dismissals, added mobile `.table-scroll` wrapping, fixed played-fixture commentary replay on reload, locked played `/fantasy` picks, and added a 404 route + favicon.
   * *Independently verified:* Re-ran the 50-match simulation check (`0/50` bowler `runsConceded` mismatches, down from `18/50`) and re-tested all 9 fixes live in Chrome with before/after screenshots (`0` console errors).
   * *Outcome:* Stable end-to-end match progression and responsive mobile UI.

5. **Standings, Playoffs & Transactional Coin Contests + Offline Unit Tests**
   * *How Code0 helped:* Added Team/Fantasy/Overall standings (`Standings.jsx`), `2–4` / `5+` team knockout playoffs (`Playoffs.jsx`, `utils/playoffs.js`), UTC daily coin claims, one-time bailout, MongoDB-transactional coin contests (`session.withTransaction`), and an offline `node --test` suite (`server/test/core.test.js`).
   * *Independently verified:* Verified Standings, 2-team Playoffs + Champion reveal, `1000`-coin cap, and `FINAL` stage badge live in Chrome; code audit caught and triggered a fix for semifinal-to-final winner seed propagation (`knockoutWinnerSeed`); ran `npm test` (**8/8 tests passing**) and `npm run build` (**55 modules**, clean build).
   * *Outcome:* Complete tournament lifecycle backed by passing automated tests.

---

## Known Limitations

1. **Google OAuth origin setup:** Email/password auth is verified end-to-end; Google Sign-In requires `http://localhost:5173` added to Authorized JavaScript origins in Google Cloud Console for `GOOGLE_CLIENT_ID` (and test users added while the app is in Testing status).
2. **Live UI vs. offline/code verification scope:** 2-human transactional coin contests and `5+` team semifinal brackets are verified via code inspection and `npm test` unit tests, while live Chrome walkthroughs focused on solo+bot leagues (`2`-team Final) and `1000`-coin cap checks.
3. **MongoDB replica-set requirement:** Coin contest escrow/settlement uses MongoDB multi-document transactions (`session.withTransaction`), requiring MongoDB Atlas or a local replica set.
4. **Mid-season squad edits & static form:** Squad customization (`POST /api/groups/:id/squad`) stays unlocked after fixtures generate, and `Player.form` remains at its seeded baseline across matches.
5. **Partial-over display format:** When an innings ends all-out mid-over, `oversBowled` is stored as a decimal (`ballsBowled / 6`) rather than `overs.balls` cricket notation.
6. **Deferred features:** Spectator betting, a dedicated coin transaction history screen, tournament batting/bowling leaderboards, and password reset / login rate-limiting were deferred for the 72-hour sprint.
