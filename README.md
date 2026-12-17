# Qulaa Live

Next.js 14 (App Router), TypeScript, Tailwind CSS and zustand.

## Run

```bash
npm install
npm run dev
```

Open http://localhost:3000. Demo login: `dummy@gmail.com` / `123456`, or press
**Use demo account**.

## Pages

| Path | What it is |
| --- | --- |
| `/login` | Sign in |
| `/games` | Games lobby |
| `/games/rocket` | Rocket Crash (the only playable game) |
| `/games/roulette`, `/lion-tiger`, `/greedy-cat` | Coming soon |
| `/profile` | Balance, stats, round history, sign out |

`/?gameId=1&token=…&securityKey=…` opens Rocket Crash directly. Any other
`gameId` goes to login.

## Rocket Crash odds

Change `HOUSE_EDGE` in `lib/crash.ts`. At `0.15` the game returns 85% of all
bets on average, and the chance of reaching a multiplier `m` is `0.85 / m`. The
Rules text in the game updates from the same number. Risk levels change the
speed and the top multiplier, not the edge.

## Before using real money

This is a front-end demo. Balance and crash points live in the browser
(`localStorage`), so a player can edit them, and the deep-link `token` and
`securityKey` are not checked. Balance, crash points and token checks must move
to a server first.
