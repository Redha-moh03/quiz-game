# تحدي الفرق — Arabic Jeopardy

A team quiz game in Arabic, built with React, Express and MongoDB. One app serves the game, the admin page and the phone "secret word" page.

## Requirements

- Node.js 18.11 or newer
- MongoDB (local, or a MongoDB Atlas cluster)

## Setup

```bash
npm install
cd server
npm install
cp .env.example .env
```

Fill in `server/.env`:

| Variable        | Purpose                                                               |
| --------------- | --------------------------------------------------------------------- |
| `MONGODB_URI`   | Your database connection string                                       |
| `PORT`          | API port (default `5000`)                                             |
| `ADMIN_KEY`     | Admin page password. **Required** if the server is on the internet    |
| `PUBLIC_URL`    | Address phones open from the QR code, e.g. `http://192.168.1.20:5173` |
| `CLIENT_ORIGIN` | Allowed browser origins, comma separated. Empty allows all            |
| `TRUST_PROXY`   | Set to `1` behind a reverse proxy                                     |

A new database starts empty. Add groups, categories, questions and flags in the admin page, or import questions from a CSV or JSON file. A category needs at least one question at 200, 400 and 600 to be playable.

## Running

```bash
# Terminal 1: API on port 5000
cd server
npm run dev

# Terminal 2: game on port 5173
npm run dev
```

| Page          | What it does                                   |
| ------------- | ---------------------------------------------- |
| `#/`          | The game                                       |
| `#/admin`     | Manage questions, categories, groups and flags |
| `#/w/<token>` | The secret word, opened on a player's phone    |

## How to play

- 2 to 4 teams, 4 to 10 categories (default 6).
- Question levels are 200, 400 and 600, with 20, 50 and 80 seconds by default.
- Other teams can steal a question.
- Each team can swap a question once per game.
- Each team can use **✨ double points** once per game. It doubles the score only if the team on turn answers correctly.

### Optional rules (⚙️ on the setup screen)

| Rule             | Options                                                                               |
| ---------------- | ------------------------------------------------------------------------------------- |
| Own questions    | Each team gets its own board (on by default)                                          |
| Half-point steal | A stolen question is worth half                                                       |
| Wrong answer     | No penalty, lose half, or lose full points                                            |
| Hidden tile      | Off, 🔥 double points, or 🎲 wager (bet from 100 up to your score, minimum limit 600) |
| Time per level   | 5 to 300 seconds                                                                      |

### After the board

- **🎯 Final round:** every team bets before seeing a 600-level question. The maximum bet is the team's score, or 200 if the score is lower. A correct answer wins the bet, a wrong one loses it.
- **⚡ Tiebreaker:** shown when the top score is tied. The fastest correct team gets 100 points.
- **🔁 Rematch:** same teams, categories and rules, with new questions.

### Keyboard shortcuts

| Key               | Action                               |
| ----------------- | ------------------------------------ |
| `Space` / `Enter` | Show the answer                      |
| `P`               | Pause or resume                      |
| `1`–`4`           | That team answered correctly         |
| `Shift` + `1`–`4` | That team answered wrong             |
| `0`               | Nobody answered                      |
| `Esc`             | Go back (before the answer is shown) |

## Secret word (yes / no)

Set a category's mode to **سرّي (QR)** in the admin page. The screen then shows a QR code instead of the word. The answering player scans it and taps to show the word, which starts the timer. The phone must be able to reach `PUBLIC_URL`.

## Admin page

- **Pictures and audio:** attach one file to a question, up to 3 MB (PNG, JPG, WEBP, GIF, MP3, WAV, OGG, M4A).
- **Import:** CSV (`category, points, question, answer, img`) or an exported JSON file, with a preview. Duplicates are skipped.
- **Export:** download the questions as `js`, `txt` or `json`.
- **Bulk actions:** move or delete several questions at once.
- **Statistics:** success rate per level and category, with suggestions for questions that are too easy or too hard.
- **Reports:** review questions that players flagged with 🚩.

## Project structure

```text
src/
  App.jsx        connects the pieces
  game/          game logic: reducer, rules, scoring, picking
  hooks/         open question, loading, used questions
  screens/       Setup, Board, End, FinalRound
  components/    shared UI
  admin/         admin page tabs
server/
  models/        MongoDB schemas
  routes/        API endpoints
  lib/           helpers
  scripts/       backup and maintenance
test/            frontend game tests
server/test/     server tests
```

## Tests

```bash
npm test
```

## Deploy

```bash
npm run build        # creates dist/
cd server
npm start            # serves the API and dist/ on one port
```

Set `PUBLIC_URL` to your domain, use a long `ADMIN_KEY`, and set `TRUST_PROXY=1` behind a proxy.

## Backup

```bash
cd server
npm run backup       # server/backups/backup-<date>.json
```

The backup contains categories, groups, questions and flags. It does **not** include uploaded pictures or audio, so back up the database itself to keep those.
