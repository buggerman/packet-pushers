# Packet Pushers

A faithful browser remake of Beermat Software's Dope Wars 2.x, dressed up as a Game Boy LCD. Made by sgtbug, inspired by the Beermat classic.

## Play

- **Web:** [packetpushers.app](https://www.packetpushers.app)
- **Game Boy:** [sgtbug.itch.io/packet-pushers](https://sgtbug.itch.io/packet-pushers)

## The game

You start in debt to Honest Harry, with $5,500 owed and $2,000 in cash. Buy low, sell high, and finish with as much money as you can before time runs out.

- **Game length:** 15, 30, 60 or 90 days, chosen at New Game.
- **13 drugs:** Acid, Cocaine, Crack, Ecstasy, Hashish, Heroin, MDA, Mushrooms, Opium, Peyote, Special K, Speed and Weed.
- **11 cities:** New York, London, Los Angeles, Derby, Sydney, San Francisco, Paris, Chicago, Toronto, Johannesburg and Montreal, each with local subway stops and an airport.
- **Places:** the bank and loan sharks, the Super Store (Handbag to Rubber Chicken Launcher), the hospital, cop chases, the old lady's tips, and price spikes and crashes.

The rules, odds and texts match 2.x exactly. Only the look is new: Game Boy pixel portraits, the original 2.x sounds, and eight themes to pick from the View menu or at New Game: GBC, DMG, APPLE II, PALM, MAC OS X, WINDOWS 98, WINDOWS XP and WINDOWS VISTA.

## Controls

Mouse, touch or keyboard, on phones, tablets and desktops. In dialogs, Enter confirms and Esc cancels. In the drug lists, the arrow keys move the selection and Enter buys or sells.

On desktop, **Pop out** (in the View menu, or the button on the title bar) moves the game into a small separate window, so it can run on the side like the original Windows app. A game in progress comes along with it.

## High scores

- **[packetpushers.app](https://www.packetpushers.app)** (branch `next`) keeps a global leaderboard per game length. Scores can't be faked: the server signs a seed for each game, the browser records every move, and on submission the server replays the game with the same rules engine and stores the score its own replay produces. Each game can be submitted once. A game started offline still plays, but can't be submitted.
- **local.packetpushers.app** (branch `main`, GitHub Pages) keeps high scores in the browser only. It can view the global leaderboard but not submit to it.

## Development

Plain HTML, CSS and JavaScript with no build step.

- `rules.js`: the game engine, with no DOM dependencies; it runs in the browser and on the server.
- `script.js`, `pp.css`, `index.html`: the interface.
- `api/` (used from `next`): Vercel functions: `start.js` (signed seeds), `leaderboard.js` (replay check, reads and writes), `keepalive.js` (a daily cron that stops the Supabase project from pausing).
- `supabase-schema-v2.sql`: the leaderboard table.
- Tests: `node test/sim.js` (random-play sanity checks) and, on `next`, `node test/replay.js` (replays games and rejects edited ones).

The two branches stay separate and are never merged: `next` deploys to Vercel and `main` to GitHub Pages.

## 🎖️ Tribute

This game is a love letter to the original Dope Wars by Beermat Software, which introduced countless players to the addictive world of virtual entrepreneurship in the 1990s shareware scene. The rules, odds and texts follow Dope Wars 2.x exactly; only the presentation is new.

*"Some games teach you about economics. Others teach you about life. Dope Wars taught us about both."*

## 🔊 Sound Attribution

The retro sound effects used in this game are from the original Dope Wars developed by Beermat Software and other contributors from the 1990s shareware scene. These classic audio assets are used here as tribute to honor the game that inspired this project.

- **Original Dope Wars** © Beermat Software and contributors
- **Sound Effects** © Their respective creators from the original Dope Wars development team

All sound assets remain the property of their original creators and are used with respect for their contribution to gaming history.

---

*Transport back to the 80s and see if you can become the ultimate Packet Pusher!*