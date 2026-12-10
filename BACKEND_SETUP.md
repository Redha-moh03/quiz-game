# Quiz game backend (MERN) — setup guide

Unzip this archive **in the root of your `quiz-game` repo** (the folder that has `package.json`, `index.html`, `src/`, `public/`).
Say "yes / merge / replace" when asked about existing files.

## 1. What goes where

```
quiz-game/
├── .gitignore                  ← REPLACED (adds .env and dist)
├── vite.config.js              ← REPLACED (adds the /api proxy for dev)
├── BACKEND_SETUP.md            ← NEW (this file, you can delete it later)
├── src/
│   ├── App.jsx                 ← REPLACED (loads data from the API, "add question" button)
│   ├── CategoryPicker.jsx      ← REPLACED (gets categories as a prop instead of importing them)
│   ├── AddQuestion.jsx         ← NEW  (the add question / new category window)
│   ├── addquestion.css         ← NEW  (styles for that window)
│   ├── api.js                  ← NEW  (small fetch helper for the backend)
│   └── data/                   ← UNTOUCHED (questions.js / categories.js / groups.js stay)
└── server/                     ← NEW FOLDER (the whole backend)
    ├── package.json
    ├── .env.example
    ├── index.js                (Express app)
    ├── models/Category.js
    ├── models/Question.js
    ├── routes/categories.js
    ├── routes/questions.js
    ├── middleware/admin.js     (optional admin key check)
    └── scripts/seed.js         (moves questions.js + categories.js into MongoDB)
```

Your existing files `index.html`, `main.jsx`, `styles.css`, `package.json`, `public/` are not changed.

## 2. First-time setup

You need Node 18.11+ and a MongoDB: either local MongoDB Community, or a free MongoDB Atlas cluster.

```bash
# from the repo root
npm install                       # frontend (as before)

cd server
npm install                       # backend dependencies
cp .env.example .env              # (Windows: copy .env.example .env)
```

Open `server/.env` and set `MONGODB_URI` (local default is already filled in).

### Move all your questions into MongoDB (seed)

```bash
cd server
npm run seed:dry     # optional: prints what would be imported, no database needed
npm run seed         # imports 60 categories + 9000 questions
```

* Safe to run again — it skips anything that already exists and never touches questions you added from the UI.
* `npm run seed:reset` **deletes everything** (including questions added from the UI) and re-imports from `questions.js`.

## 3. Run it (two terminals)

```bash
# terminal 1 — backend   (http://localhost:5000)
cd server
npm run dev

# terminal 2 — frontend  (http://localhost:5173)
cd ..            # repo root
npm run dev
```

In dev, Vite forwards every `/api/...` request to port 5000 so there is nothing else to configure.

## 4. Using the new feature

On the first screen press **➕ إضافة سؤال / فئة**:

* **فئة موجودة** — pick the category, the level (200 / 400 / 600), type the question and answer.
  The window shows how many questions that category already has per level.
* **فئة جديدة** — type a name + emoji; the category is created and your first question is saved.
  The window then switches to that category so you can keep adding questions.
* For the **flags** category an optional "flag code" field appears (e.g. `sa`) — the file `public/flags/sa.svg` must exist.
* Exact duplicates (same category + level + question + answer) are rejected.
* New categories appear under the **أخرى** group in the picker. To put one in another group, add its id to `src/data/groups.js`
  (the id is `custom_xxxxxxxx`, visible in `GET /api/categories`).

Tip: a category needs questions in all three levels to be fully playable; an empty level shows "لا توجد أسئلة هنا بعد".

## 5. How the game uses the database

* On load the game calls `GET /api/categories`.
* When you press **ابدأ اللعبة** it calls `GET /api/questions?cats=<the 6 chosen ids>` and gets back the exact same shape as
  `questions.js` (`{ cat: { 200: [[q, a, img?]], 400: [...], 600: [...] } }`), so the game logic is unchanged.
  Only the 6 chosen categories are downloaded, not all 9000 questions.
* **Offline fallback:** if the API can't be reached (or the DB is empty) the game shows a warning and falls back to the old local
  `questions.js` / `categories.js`, so it never breaks. That is why those files are kept — they are also the seed source.

## 6. Protecting the "add" feature (important when public)

Anyone who can reach your API can add questions. Set `ADMIN_KEY=something-long` in `server/.env`:
the UI then shows an "admin key" field and the server rejects add requests without it. Reading questions stays public.
(This is a shared password, not user accounts — fine for a family/friends game.)

## 7. Deploying

GitHub Pages / Netlify static hosting can only serve the frontend — **the Express API needs a Node host**
(Render, Railway, Fly.io, a VPS...) plus MongoDB Atlas. Two options:

1. **One server for everything:** run `npm run build` in the repo root (creates `dist/`), then start `server` with
   `npm start` — Express automatically serves `dist/` and the API from the same domain. No extra config.
2. **Separate hosts:** build the frontend with `VITE_API_URL=https://your-api.example.com/api npm run build`
   and set `CLIENT_ORIGIN=https://your-frontend.example.com` in the server's environment.

Never commit `server/.env` (the new `.gitignore` already excludes it).

## 8. API reference

| Method | URL | Body | Notes |
|---|---|---|---|
| GET | `/api/categories` | – | `[{id,name,icon,counts:{200,400,600}}]` |
| GET | `/api/questions?cats=a,b,c` | – | grouped like `questions.js` |
| POST | `/api/categories` | `{name, icon}` | needs `x-admin-key` if `ADMIN_KEY` is set |
| POST | `/api/questions` | `{categoryId, points, q, a, img?}` | needs `x-admin-key` if `ADMIN_KEY` is set |
| GET | `/api/config` | – | `{adminKeyRequired}` |
