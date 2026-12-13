# Home page captures for the first-screen PR

Screenshots for the pull request from branch `art/home-first-screen`. This branch holds only these images and is not meant to be merged. Delete it once that PR is merged or closed. `vercel.json` here turns off Vercel deployments for this branch.

Both builds were made locally (`npm run build`), "before" from main at bdfd145 and "after" from the PR branch, then served to Playwright 1.62.1 Chromium through request routing, with reduced motion and after scrolling the page so lazy images load. No production site was visited.

- `home-390-*`: 390x844, device scale 3, mobile emulation.
- `home-1440-*`: 1440x900, device scale 1.
- `*-first-screen.jpg`: what shows before any scrolling. `*-full.jpg`: the whole page.
