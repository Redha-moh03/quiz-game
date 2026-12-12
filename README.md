# Arabic Jeopardy (تحدي الفرق)

```text
Everything (questions, categories, groups, flags) now lives in MongoDB.
The game, the admin page and the phone "secret word" page are all served by the same React app.
```

## FIRST-TIME SETUP

```text
1) npm install                       (root)
   cd server && npm install          (server)

2) cp server/.env.example server/.env   and fill it in:
     MONGODB_URI  your database
     ADMIN_KEY    password for the admin page (REQUIRED if the server is on the internet)
     PUBLIC_URL   address phones open for the yes/no QR code, e.g. http://192.168.1.20:5173

3) Database (only once, if you already ran "npm run seed" before):
     cd server
     npm run migrate:v2     groups + "secret" mode for the yesno category
     npm run seed:flags     copies public/flags/*.svg into the database
   Fresh database? run  npm run seed  first, then the two commands above.

   After seed:flags worked you can delete the public/flags folder.
   NEVER run "npm run seed -- --reset" again: it wipes everything you edited in the admin page.
```

## RUNNING

```text
Terminal 1:  cd server && npm run dev        (API on :5000)
Terminal 2:  npm run dev                     (game on :5173, also reachable from your phone via http://<your-ip>:5173)

Pages
  #/            the game
  #/admin       edit questions / categories / groups / flags
  #/w/<token>   what a player sees after scanning the yes/no QR code
```

## YES / NO CATEGORY (secret word)

```text
When the "yesno" tile is opened, the screen shows a QR code instead of the word.
The player who is answering scans it with his phone and taps "show the word";
the timer starts at that moment. The word is never sent to the main screen.
Any category can use this: Admin > Categories > mode = "سرّي (QR)".
The phone must be able to reach the address in PUBLIC_URL (same Wi-Fi, or your deployed domain).
```

## GAME RULES (setup screen > ⚙️ قواعد اللعبة)

```text
  number of categories   4 to 10
  own questions          each team gets its own board (on by default)
  half-points steal      optional
  swap question          once per team per game
  seconds per level      200 / 400 / 600 each has its own time
  wrong answer           no penalty, half, or full points are taken from the team that answers wrong
                         (✗ on the answer screen; the other teams can still steal, Shift+1..4 on the keyboard)
  hidden tile            one random tile per game that looks like the others:
                           🔥 double points   or   🎲 wager (the team on turn bets 100..max(600, its score)
                           before it sees the question; right = +bet, wrong = -bet)
The rules are remembered for the next game. "🔁 Rematch" on the end screen keeps teams, categories and rules and
draws new questions.
```

## QUESTION PICTURES, IMPORT, STATS, REPORTS (admin page)

```text
  🖼️ pictures      each question can have an uploaded picture (png / jpg / webp / gif, max 3 MB) stored in
                   MongoDB, in addition to the flag code. Audio can be added the same way later (models/Media.js).
  استيراد          CSV (category, points, question, answer, img) or the JSON made by "export JSON".
                   It shows a preview first and skips questions that already exist in the category.
  bulk actions     tick questions in the list, then move them to another level / category, or delete them.
  الإحصائيات       every closed question is counted (asked / answered right). The tab shows the success rate per
                   level and category and suggests moving questions that are too easy / too hard for their level.
  البلاغات         "🚩 إبلاغ" on the answer screen flags a question; reports are merged and listed in the admin page.
No migration is needed: the new fields are created on first use.
```

## CODE MAP

```text
  src/App.jsx            wires the pieces together (about 130 lines)
  src/game/              pure game logic: reducer, rules, scoring, question timer, picking  (unit tested)
  src/hooks/             useQuestion (open question + timer + secret word), useBootstrap, useUsedQuestions, ...
  src/screens/           Setup, Board, End
  src/components/        RulesPanel, ChosenBar, ReportBox, Toast
  src/admin/             one file per admin tab (questions, import, stats, reports, categories, groups, flags)
  server/lib/            pure helpers (import planning, difficulty review, text normalising)  (unit tested)
  npm test               runs all unit tests (Node 18+, no extra packages)
```

## DEPLOY

```text
npm run build           (root)  -> dist/
cd server && npm start         -> serves the API and dist/ together on one port
Set PUBLIC_URL to your domain, ADMIN_KEY to something long, TRUST_PROXY=1 behind a proxy.
```

## BACKUP

```text
cd server && npm run backup     -> server/backups/backup-<date>.json
```

