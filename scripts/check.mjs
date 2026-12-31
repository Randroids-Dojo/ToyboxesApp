import assert from "node:assert/strict";
import { readFile, readdir, access } from "node:fs/promises";
import { resolve } from "node:path";

const base = process.argv[2];
const site = "https://toyboxes.app";
const routes = [
  "/",
  "/games/jokers-run/",
  "/games/perspective-opus/",
  "/games/keepsies/",
  "/games/keepsies/waitlist-privacy/",
  "/support/",
  "/privacy/",
  "/games/poleline/privacy/",
  "/games/poleline/support/",
];
const load = async (path) => {
  if (!base)
    return readFile(
      `dist${path.endsWith("/") ? `${path}index.html` : path}`,
      "utf8",
    );
  const response = await fetch(new URL(path, base));
  assert.equal(response.status, 200, `${path} must return 200`);
  assert(
    !response.headers.get("x-robots-tag")?.includes("noindex"),
    `${path} must be indexable`,
  );
  return response.text();
};
const titles = new Set();
const descriptions = new Set();
const assets = new Set();
const unescape = (str) =>
  str
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'");
const attribute = (tag, name) =>
  unescape(tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1] || "");

for (const path of routes) {
  const html = await load(path);
  assert.match(html, /<html lang="en">/);
  assert.equal(
    (html.match(/<h1[ >]/g) || []).length,
    1,
    `${path}: exactly one H1`,
  );
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  assert(title && !titles.has(title), `${path}: unique title`);
  titles.add(title);
  const description = html.match(
    /<meta name="description" content="([^"]+)"/,
  )?.[1];
  assert(
    description && !descriptions.has(description),
    `${path}: unique description`,
  );
  descriptions.add(description);
  assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
  assert(
    html.includes(`rel="canonical" href="${site}${path}"`),
    `${path}: canonical`,
  );
  assert(!html.includes('content="noindex'), `${path}: robots`);
  assert(
    html.includes('<main id="main"'),
    `${path}: main landmark and skip target`,
  );
  for (const match of html.matchAll(
    /<script type="application\/ld\+json">(.*?)<\/script>/gs,
  )) {
    const data = JSON.parse(match[1]);
    assert.equal(data["@context"], "https://schema.org");
    assert(data["@graph"].some((node) => node["@type"] === "Organization"));
    if (/^\/games\/[^/]+\/$/.test(path)) {
      assert(
        data["@graph"].some(
          (node) =>
            node["@type"]?.includes("VideoGame") &&
            (node.operatingSystem === "Android" ||
              node["@type"].includes("WebApplication")) &&
            node.isAccessibleForFree === false,
        ),
      );
    }
  }
  for (const match of html.matchAll(/<(?:a|link|script|img)\b[^>]*>/g)) {
    const tag = match[0];
    if (tag.startsWith("<img")) {
      assert(
        /\salt="[^"]*"/.test(tag),
        `${path}: image needs an alt attribute`,
      );
      assert(
        /\swidth="\d+"/.test(tag) && /\sheight="\d+"/.test(tag),
        `${path}: image dimensions`,
      );
      for (const candidate of attribute(tag, "srcset").split(",")) {
        const url = candidate.trim().split(/\s+/)[0];
        if (!url.startsWith("/")) continue;
        await access(resolve(`dist${url}`));
        assets.add(url);
      }
    }
    const href = attribute(tag, "href") || attribute(tag, "src");
    if (!href) continue;
    if (href.startsWith("/") || href.startsWith("#")) {
      const target = new URL(href, site + path);
      const resource = target.pathname;
      const targetFile = `dist${resource.endsWith("/") ? `${resource}index.html` : resource}`;
      await access(resolve(targetFile));
      if (target.hash) {
        const targetHtml = await readFile(targetFile, "utf8");
        assert(
          targetHtml.includes(`id="${target.hash.slice(1)}"`),
          `${path}: anchor ${href}`,
        );
      }
      if (!resource.endsWith("/")) assets.add(resource);
    }
    if (href.includes("play.google.com/store/apps/details")) {
      const url = new URL(href);
      assert(
        ["app.toyboxes.jokersrun", "app.toyboxes.perspectiveopus", "app.toyboxes.keepsies"].includes(
          url.searchParams.get("id"),
        ),
      );
      assert.equal(
        new URLSearchParams(url.searchParams.get("referrer")).get("utm_source"),
        "toyboxes.app",
      );
    }
  }
  console.log(
    `PASS ${path}: metadata, structured data, semantic HTML, links and images`,
  );
}
const sitemap = await load("/sitemap.xml");
for (const route of routes)
  assert(
    sitemap.includes(`<loc>${site}${route}</loc>`),
    `${route}: sitemap entry`,
  );
assert.equal((sitemap.match(/<loc>/g) || []).length, routes.length);
assert.match(await load("/robots.txt"), /User-agent: \*\nAllow: \/\n/);
assert((await load("/robots.txt")).includes(`Sitemap: ${site}/sitemap.xml`));
if (base) {
  for (const path of assets) {
    const response = await fetch(new URL(path, base), { method: "HEAD" });
    assert.equal(response.status, 200, `Live asset ${path}`);
  }
  const missing = await fetch(new URL("/this-page-does-not-exist/", base));
  assert.equal(missing.status, 404, "Unknown routes return a real 404");
  assert((await missing.text()).includes("This box is empty."));
}
// Keepsies is out: only its public address may appear, never a QA or preview host.
if (!base) {
  const banned = ["keepsies-game", "keepsies-qa", "vercel.app/keepsies"];
  for (const name of await readdir("dist", { recursive: true })) {
    const file = `dist/${name.replaceAll("\\", "/")}`;
    if (!/\.(html|js|css|xml|txt|json|svg)$/.test(file)) continue;
    const text = await readFile(file, "utf8");
    for (const word of banned)
      assert(!text.includes(word), `${file} must not link to a test build of the game (${word})`);
  }
  console.log("PASS no links to Keepsies test builds in dist");
}
// Every web version lives on toyboxes.app: link <slug>.toyboxes.app, never a vercel.app address.
if (!base) {
  for (const name of await readdir("dist", { recursive: true })) {
    const file = `dist/${name.replaceAll("\\", "/")}`;
    if (!/\.(html|js|css|xml|txt|json|svg)$/.test(file)) continue;
    const hosts = (await readFile(file, "utf8")).match(/[a-z0-9-]+\.vercel\.app/gi) ?? [];
    assert.deepEqual(hosts, [], `${file} links a vercel.app address instead of its toyboxes.app one`);
  }
  console.log("PASS web versions linked on toyboxes.app, not vercel.app");
}

// Shared navigation begins at the first game. The Keepsies page also points
// readers straight to the remaining games below it.
for (const path of [...routes, ...(!base ? ["/404.html"] : [])]) {
  const html = await load(path);
  for (const label of ["Main", "Footer"]) {
    assert(html.includes(`<nav aria-label="${label} navigation"><a href="/#keepsies">Our games</a>`), `${path}: ${label} starts at the first game`);
  }
  assert(!html.includes("play.google.com/store/apps/developer?id=Toyboxes"), `${path}: retired developer listing`);
  if (path === "/") {
    const first = html.indexOf('id="keepsies"');
    assert(first >= 0 && first < html.indexOf('id="games"'), "Keepsies precedes the other games");
  }
  if (path === "/games/keepsies/") {
    assert.equal(html.match(/href="\/#games"/g)?.length, 2, "Both links to the remaining games stay in place");
  }
}

// Older players are pointed to the Toyboxes Outgrown site (owner, 2026-12-15), from the home page and every footer.
// Legal: "Outgrown" is never used alone and never next to "Link"; the site's own address doesn't count as label text.
for (const path of routes) {
  const html = await load(path);
  assert(html.includes('href="https://outgrown.toyboxes.app/">Toyboxes Outgrown, for teens and adults</a>'), `${path}: footer leads to Toyboxes Outgrown`);
  const words = html.replace(/<[^>]+>/g, " ").replace(/https?:\/\/\S+/gi, " ").replace(/\s+/g, " ");
  assert.doesNotMatch(words, /(?<!\bToyboxes )\bOutgrown\b/i, `${path}: "Outgrown" without "Toyboxes"`);
  assert.doesNotMatch(words, /\b(?:link\W+outgrown|outgrown\W+link)\b/i, `${path}: "Link" next to the label`);
}
{
  const home = await load("/");
  assert(home.includes('<a class="button outgrown-button" href="https://outgrown.toyboxes.app/">Visit Toyboxes Outgrown</a>'), "/: the Toyboxes Outgrown strip");
  console.log("PASS Toyboxes Outgrown linked from the home page and every footer");
}

// The App Store route is limited to the two Keepsies layouts. Keep the existing destinations.
const apple = '<a href="https://apps.apple.com/us/app/keepsies-collect-battle/id6847447649" aria-label="Download Keepsies on the App Store"><img src="/assets/app-store.svg" width="120" height="40" alt="Download on the App Store"></a>';
for (const path of routes) {
  const html = await load(path);
  const expected = path === "/" || path === "/games/keepsies/" ? 1 : 0;
  assert.equal(html.split("https://apps.apple.com/").length - 1, expected, path);
  const credit = "iPhone and iPad are trademarks of Apple Inc., registered in the U.S. and other countries.";
  assert(!html.includes(credit), path);
  if (path === "/") {
    assert(html.includes("In Keepsies, win a friend's card or lose yours.<br>Chase the ace or change your perspective."));
    assert(html.includes(">New from Toyboxes</p>"));
    assert(!html.includes("On iPhone and iPad"));
    const description = "In Keepsies, win a friend&#39;s card or lose yours. Play in your browser. Fly through a canyon in Joker’s Run or turn a page into a 3D stage in Perspective Opus.";
    for (const attribute of ['name="description"', 'property="og:description"']) {
      assert.equal(html.split(`<meta ${attribute} `).length, 2, attribute);
      assert(html.includes(`<meta ${attribute} content="${description}">`), attribute);
    }
  }
  assert.equal(html.includes("Apple, the Apple logo and App Store are trademarks of Apple Inc., registered in the U.S. and other countries."), expected === 1, path);
  if (expected) assert(html.includes(`<span class="k-stores">${apple}<a class="play-link"`), path);
}
const badge =
  /<a class="play-link" href="https:\/\/play\.google\.com\/store\/apps\/details\?id=app\.toyboxes\.keepsies&amp;[^"]*" aria-label="Get Keepsies on Google Play"><img src="\/assets\/google-play-badge\.png" width="646" height="250" alt="Get it on Google Play"><\/a>/;
for (const path of ["/", "/games/keepsies/"]) {
  const html = await load(path);
  assert(html.includes('<a class="k-play" href="https://keepsies.toyboxes.app/?utm_source=toyboxes.app&amp;utm_medium=referral&amp;utm_campaign=storefront-web">Play now</a>'), `${path}: Play now link, tagged for Keepsies' counts`);
  assert(badge.test(html), `${path}: Google Play badge for Keepsies`);
  assert(!/coming soon/i.test(html), `${path}: Keepsies is out, not coming soon`);
  // Toyboxes games are paid for once. No page calls Keepsies free.
  assert(!/\bfree\b/i.test(html), `${path}: never calls a game free`);
}
// The waitlist form is gone. api/waitlist.js stays for old pages that still post to it, and lands here.
for (const path of [...routes, "/games/keepsies/joined/", "/games/keepsies/try-again/"])
  assert(!(await load(path)).includes("<form"), `${path}: no waitlist form`);
for (const path of ["/games/keepsies/joined/", "/games/keepsies/try-again/"]) {
  const html = await load(path);
  assert(html.includes('<meta name="robots" content="noindex">'), `${path}: noindex`);
  assert(html.includes('href="https://keepsies.toyboxes.app/?utm_source=toyboxes.app&amp;utm_medium=referral&amp;utm_campaign=storefront-web"'), `${path}: leads to the game`);
  assert(!(await load("/sitemap.xml")).includes(path), `${path}: not in the sitemap`);
}
// Option2 is only for invited testers so far: its policy is online for the app stores, but nothing leads there.
{
  const path = "/games/option2/privacy/";
  const html = await load(path);
  assert(html.includes("<h1>Option2 privacy policy</h1>") && html.includes("app.toyboxes.option2"), `${path}: names the game`);
  assert(html.includes("mailto:support@toyboxes.app"), `${path}: says who to ask`);
  assert(html.includes('<meta name="robots" content="noindex">'), `${path}: noindex`);
  assert(!(await load("/sitemap.xml")).includes(path), `${path}: not in the sitemap`);
}
// No Android price for Keepsies on either page: Google Play shows it. The download becomes free on a day we can't know when
// this is built, so a price here would be false from that day.
for (const path of ["/", "/games/keepsies/"]) {
  const html = await load(path);
  assert(!/\$\s?\d|\bUSD\b/.test(html), `${path}: no price`);
  assert(!/k-sale|play-sale-1|data-ends/.test(html), `${path}: nothing left of the December sale`);
}
assert(!/Both Android games/.test(await load("/")), "/: the paid downloads are named, because Keepsies is on Android too");
console.log("PASS no Android price for Keepsies on the home page or its own page");
assert(
  (await load("/games/keepsies/")).includes('<p class="purchase-note">On the web, you can play Set 1 before you pay. One payment there opens every set, now and to come.</p>'),
  "/games/keepsies/: the pay once promise under the badge",
);
// The web payment never covers an app a store charges for, and nobody sends a web or iPhone buyer to Google Play.
{
  const page = await load("/games/keepsies/");
  assert(!page.includes("Nothing else is for sale"), "/games/keepsies/: the apps cost money in the stores");
  assert(page.includes("If a store charges for the app, that is a separate purchase."), "/games/keepsies/: the store purchase is named");
  assert(page.includes("or in the app from Google Play or the App Store."), "/games/keepsies/: the iPhone app is named");
  const help = await load("/support/");
  assert(!/Both Android games|Purchases are handled by Google Play/.test(help), "/support/: Keepsies is on the web and on iPhone too");
  for (const words of ["Email about Keepsies", "https://keepsies.toyboxes.app/terms/privacy", "https://support.link.com/", "within the last 48 hours", "https://reportaproblem.apple.com/", "within 14 days of buying, for any reason", "A guest game closes after 3 days away"])
    assert(help.includes(words), `/support/: ${words}`);
  console.log("PASS Keepsies on the support page, and who refunds what");
}
// The music video: a plain link to YouTube around a local still. No player, and nothing from YouTube, until pressed.
{
  const html = await load("/games/keepsies/");
  assert(html.includes('id="music-video"'), "/games/keepsies/: the music video section");
  assert(html.includes('<a class="k-video-frame" href="https://www.youtube.com/watch?v=ZikJ0NrjAEE"'), "/games/keepsies/: the video links to YouTube");
  for (const path of routes) {
    const page = await load(path);
    assert(!page.includes("<iframe"), `${path}: no embedded player in the HTML`);
    assert(!/src="https:\/\/[^"]*(youtube|ytimg)/.test(page), `${path}: nothing loads from YouTube before play`);
  }
  assert((await load("/privacy/")).includes("Nothing loads from YouTube until you press play."), "/privacy/: the video is documented");
  console.log("PASS the music video waits for a press");
}
console.log("PASS Keepsies play links and old waitlist landing pages");
console.log(
  `PASS sitemap, robots.txt${base ? `, ${assets.size} live assets and real 404` : ""}.`,
);
