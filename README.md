# 2027 planner

A planner for tasks, notes, goals, habits, money, renewals, documents and a journal. It comes in six styles, each with a day and a night version that follows the device, has a Together section for joint goals, runs in the browser, works offline, and syncs to a private GitHub repository.

Open it at https://our-2027-planner.mk-planner.workers.dev. It starts empty, and what you write stays on your device unless you turn on sync.

No personal data belongs in this repository. Your planner lives on your devices and in a separate private repository.

## Run it

    npm install
    npm run dev          # local development
    npm test             # file formats, merging, sync, gym, renewals and payoff sums
    npm run build        # dist/, for any static host
    npm run build:single # dist-single/index.html, one file you can double-click

## What it writes to your data repository

| File | Holds |
|---|---|
| `tasks.md` | Checklist, one task a line. `note:Tasks/Name` on a task points to the note that holds its steps |
| `notes/*.md` | One note a file |
| `files/notes/` | Photos and files attached to notes, up to 10 MB each. Photos are made smaller first |
| `daily/YYYY-MM-DD.md` | Focus, journal, wins and learnings |
| `reviews/2027-W01.md`, `reviews/2027-01.md` | Weekly and monthly reviews |
| `goals.json`, `habits.json`, `money.json` | Life goals and 2027 goals, habit stamps, balances, loans, limits, the purchases you add, and “What if?” plans with debt targets (`src/lib/whatif.mjs`) |
| `gym.json` | Workouts, cardio, the gym and home plans, and weigh-ins with targets (`src/lib/weight.mjs`) |
| `renewals.json` | What runs out, when, and how early to be reminded |
| `bond/2027-01.json` | Purchases sent from the Bond app, one file a month. The planner only reads them. The format is in `src/lib/bond.mjs` |
| `inbox.json` | Quick notes from the Today page, waiting for Claude to read and clear them. The box shows once GitHub is connected |
| `wishes.json` | Things to buy one day: need or like, a rough price, and the prices found at each shop |
| `clients.json` | Businesses to offer work to, and where each one has got to. The steps are in `src/lib/clients.mjs` |
| `documents.json` | A list of documents, each with a link to the file in Google Drive. Never the file, or its number |
| `drive.json` | The Google client ID that lets notes save files to Google Drive. It isn’t a secret. The hour-long permission Google gives is never saved |
| `files.json` | Optional: the name, folder and link of every file in Google Drive, for the search on the Documents page. A script makes it, and the app only reads it |

`tasks.md`, `notes/` and `daily/` match the earlier Life OS app, so those files can be copied straight in.

## Publishing

Cloudflare Workers watches `main`. Each push runs the tests, builds the site and publishes it, with the settings in `wrangler.jsonc`. If a test or the build fails, the live site doesn't change. The old Netlify site no longer updates.

## Styles

`paper`, `arcade`, `comic`, `fruit-stand`, `toy-synth` and `aquarium`. Each has its own page after a build, so `/comic` opens an empty planner in that style. The style is a setting on each device. Each lives in `src/looks/`.

Set `SITE=https://your-address` when building to add preview pictures to shared links. The host needs to serve `/comic` from `comic.html`, as Cloudflare does.

## Files in Google Drive

A note can keep a photo or file in the planner, or save it to a folder called 2027 planner in Google Drive and keep its link. The steps are in Settings, under Google Drive. It asks only for `drive.file`, so it can see the files it adds and nothing else. Google sends people back to `/drive`, which is `public/drive.html`.

## Joint goals

- Joint goals and the shared wish list sync as one file, `together.json`, to a second private repository. Nothing else is ever sent there.
- The token for it must open only that repository. The app checks, and refuses one that opens any other private repository.
- An invite link contains that token, so treat it like a key. To cancel an invite, or to stop sharing, delete the token on GitHub.

## How sync behaves

- Changes save on the device first, then sync a few seconds later.
- Edits from two devices are merged. Different changes are both kept. If both devices change the same single value, such as one balance, the device that syncs last wins.
- An edit beats a deletion.
- It checks on every sync that the repository is private, and stops if it isn't.
- The token is stored in the browser. Use a fine-grained token limited to the data repository, with Contents set to Read and write.
