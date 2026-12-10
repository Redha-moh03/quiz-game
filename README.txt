Arabic Jeopardy (تحدي الفرق)
=============================

Everything (questions, categories, groups, flags) now lives in MongoDB.
The game, the admin page and the phone "secret word" page are all served by the same React app.


FIRST-TIME SETUP
----------------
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


RUNNING
-------
Terminal 1:  cd server && npm run dev        (API on :5000)
Terminal 2:  npm run dev                     (game on :5173, also reachable from your phone via http://<your-ip>:5173)

Pages
  #/            the game
  #/admin       edit questions / categories / groups / flags
  #/w/<token>   what a player sees after scanning the yes/no QR code


YES / NO CATEGORY (secret word)
-------------------------------
When the "yesno" tile is opened, the screen shows a QR code instead of the word.
The player who is answering scans it with his phone and taps "show the word";
the timer starts at that moment. The word is never sent to the main screen.
Any category can use this: Admin > Categories > mode = "سرّي (QR)".
The phone must be able to reach the address in PUBLIC_URL (same Wi-Fi, or your deployed domain).


DEPLOY
------
npm run build           (root)  -> dist/
cd server && npm start         -> serves the API and dist/ together on one port
Set PUBLIC_URL to your domain, ADMIN_KEY to something long, TRUST_PROXY=1 behind a proxy.


BACKUP
------
cd server && npm run backup     -> server/backups/backup-<date>.json
