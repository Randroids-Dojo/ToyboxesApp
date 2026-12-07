# Toyboxes App

The public home of Toyboxes games at https://toyboxes.app, for web, Android and (once the Apple account is approved) iOS versions alike. The interactive town stays at https://toyboxes.games in the separate Toyboxes repository.

- Start user-facing answers with 🤖️.
- Keep commits and PR descriptions free of assistant attribution.
- Use real gameplay captures. Keep image provenance in docs/ASSETS.md.
- Keep game descriptions accurate, including Joker's Run's one replayable mission.
- Generate ordinary HTML and links; essential content must work without JavaScript.
- Keep the canonical domain toyboxes.app. Keep www as a permanent redirect.
- A game's web version lives at `<slug>.toyboxes.app` (a domain on that game's own Vercel project). Link those, never `*.vercel.app` addresses. iOS listings use toyboxes.app game, support and privacy pages, the same as Android. Do not mention iOS on the site until a game is live on the App Store.
- Use src/games.mjs as the game catalog and scripts/build.mjs for shared page templates.
- Run npm run build and npm run check. Inspect desktop and mobile in the collaborative browser before publishing.
- Check the linked Vercel project is toyboxes-app in randroid88s-projects before deploying. Do not deploy this site to the toyboxes town project.
- Never commit secrets or .env files. No extra tracking without documenting it accurately.
