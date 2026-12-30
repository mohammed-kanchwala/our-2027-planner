# Working on the planner's code

React and Vite, no server. Live at https://our-2027-planner.mk-planner.workers.dev. Every push to `main` is tested, built and published by Cloudflare within a few minutes.

- The owner's data is in a separate private repository, `planner-2027-data`. Never put personal data, tokens or figures from it here, in examples or in tests: this code and whatever is built from it are public.
- Before pushing, run `npm test` and `npm run build`. Always use the full build: it also writes the offline file list and a page for each style.
- Check changes on a phone width (390 px) and a laptop, and in all six styles in `src/looks/`.
- `src/lib/github.mjs` lists the files the app syncs (`MANAGED`). A new data file has to be added there, and described in `CLAUDE.md` in the data repository.
- The owner's devices hold real data in the old format. A change to a file format must still read what is already saved.
- `dist/` is built, never edited or committed.
- This repository is public, so everything in it can be read by anyone, including commit messages. Commit with GitHub's `noreply` address, and make up every value used in a test: never copy one from the owner's data.
- It moved from Netlify to Cloudflare in December 2026, when Netlify's free credits ran out. Netlify is set to skip builds. Cloudflare's free plan allows 3,000 build minutes a month.
