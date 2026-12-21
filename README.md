# Qulaa Live — web games

Next.js 14 (App Router), Tailwind, Supabase (the live Qulaa Live project).
Players sign in with their Qulaa Live account. Bets and winnings change the
same `users.totalCoins` the mobile app shows.

## Setup

```bash
cp .env.example .env.local   # then fill in the two keys
npm install
npm run dev
```

`.env.local` needs the anon key and the service role key from Supabase →
Project Settings → API. The service role key stays on the server.

## Pages

| Path | What |
| --- | --- |
| `/login` | Email + password (Supabase Auth) |
| `/launch?code=…` | Entry from the mobile app (see below) |
| `/games` | Lobby |
| `/games/rocket` | Rocket Crash |
| `/games/<id>` | Coming-soon page for games marked `soon` |
| `/profile` | Name, ID, photo, coins, game history |
| `/admin` | Admin dashboard: portal stats, daily charts, games, latest rounds |
| `/admin/games` | Each game's numbers and settings; admins only |

## Database

`supabase/migrations/20261218_games.sql` adds, and changes nothing that existed:

* `games`: one row per game: open/closed, house edge, min/max bet, risk levels.
* `game_rounds`: every bet. The crash point is created here and only shown to
  the player after the round.
* `game_launch_codes`: one-time codes from the app.
* `game_*` functions. The browser only calls these; it cannot read or write the
  tables. Coin changes go to `users.totalCoins` and `user_coin_history`
  (`game_bet`, `game_win`). Admin changes go to `admin_audit_log`.

Admins are users with `isAdmin = true`, a row in `privileged_accounts`, or a
row in `game_admins` (web game panel only, added by
`20261218_game_admins.sql`; gives no admin rights in the app).
`20261218_game_admin_photos.sql` adds player photos to the admin overview.
`20261219_game_admin_dashboard.sql` adds `game_admin_dashboard` (totals, previous
period, one row per day, per game) for the admin dashboard.
`20261219_game_admin_periods.sql` makes `game_admin_overview` count whole days in
the admin's time zone, so "Today" means since midnight on both admin pages.
`20261219_game_visibility.sql` adds `game_hidden`: admins show or hide each game
for players with the switches on `/admin/games`.
`20261219_game_master_switch.sql` makes the server refuse rounds while the
"All games" switch is off.
`20261219_game_stuck_round_fix.sql` stops an abandoned flight from locking its
player out of the game.
`20261221_game_activity.sql` adds `game_activity`: real rounds and latest wins
shown on a game (private accounts are never named).
`20261221_game_players.sql` adds `game_players`: how many people played a game
recently and the latest three (private accounts are counted, never named).
`20261221_game_admin_pages.sql` adds `game_admin_rounds` and `game_admin_players`:
pages of 10 for the lists on the admin dashboard.
Admins land on `/admin` after signing in and get their own tabs.

Undo: `supabase/migrations/20261218_games_rollback.sql`.
Test without saving anything: `supabase/tests/dryrun_games.sql`.

## Adding a game

The site is built for many games. Shared pieces work for every game; each
game adds only its own rules.

| Shared | Where |
| --- | --- |
| Game list, names, tiles, round summaries | `lib/games/registry.ts` |
| Server calls, settings and round types | `lib/game.ts` |
| Bet box, dock buttons, pictures, Closed badge | `components/game/` |
| Admin stats and common settings | `components/admin/GamePanel.tsx` |
| Round history (profile, admin) | `components/RoundList.tsx`, `describeRound` |

To add one:

1. Server: a row in `public.games` and the game's own `game_*` functions.
   Coins must move only through the server, as they do for rocket.
2. `lib/games/<id>.ts`: its config and round types, server calls and
   `describe<Name>Round`.
3. An entry in `GAMES` in `lib/games/registry.ts` with `status: "live"`.
4. `app/games/<id>/page.tsx` and the game component, built from
   `components/game/`.
5. Optional: its admin section in `components/admin/gameSettings.tsx`.

Until step 3, set `status: "soon"`: the lobby shows the game and
`/games/<id>` shows a coming-soon page.

## Opening the web game from the mobile app

1. With the player's Supabase session, the app calls
   `supabase.rpc('game_create_launch_code')`. It returns a code that works
   once, for 60 seconds.
2. The app opens `https://<web domain>/launch?code=<code>`.
3. The website uses up the code and signs that player in.

Never put the player's access token, refresh token or password in the URL.
