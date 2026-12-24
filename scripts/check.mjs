import vm from "node:vm";
import assert from "node:assert/strict";
import { readFile, readdir, access } from "node:fs/promises";
import { resolve } from "node:path";
import { saleScript } from "../src/sale-script.mjs";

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
// The Play sale (src/games.mjs, keepsies.sale): above Play now and the badge on both pages, its price line (the sale's
// until 7 PM Eastern on Dec 27, the full price after) and a text link to the listing tagged for the sale.
{
  const ends = "2026-12-28T00:00:00Z";
  const sale = "US $1.00 on Google Play until 7 PM ET on Dec 27 (usually US $4.99). Local prices vary.";
  const after = "US $4.99 on Google Play. Local prices vary.";
  const link = '<a class="k-sale-link" href="https://play.google.com/store/apps/details?id=app.toyboxes.keepsies&amp;referrer=utm_source%3Dtoyboxes.app%26utm_medium%3Dreferral%26utm_campaign%3Dplay-sale-1-dec26">Get Keepsies on Google Play</a>';
  for (const path of ["/", "/games/keepsies/"]) {
    const html = await load(path);
    const blocks = html.match(/<div class="k-sale">.*?<\/div>\s*<div class="k-actions">/gs) ?? [];
    assert.equal(blocks.length, 1, `${path}: one Play sale block, right above Play now and the badge`);
    const [block] = blocks;
    const line = block.match(/<p class="k-sale-price" data-ends="([^"]+)" data-after="([^"]+)">([^<]+)<\/p>/);
    assert(line, `${path}: the sale's price line`);
    assert.equal(line[1], ends, `${path}: the sale ends at 7 PM Eastern on Dec 27`);
    assert.equal(unescape(line[2]), after, `${path}: the line after the sale`);
    // Built before the end: the sale price. Built after: the full price. A live check after the end fails until the
    // site is built again, since the HTML still holds the sale line (the script fixes it for visitors).
    assert.equal(unescape(line[3]), Date.now() < Date.parse(ends) ? sale : after, `${path}: the price line for now`);
    // The swap script sits right after the line (it reads previousElementSibling) and is exactly the trusted copy.
    assert(block.includes(`</p><script>${saleScript}</script>`), `${path}: the swap script, right after the line`);
    assert(block.replace(/<\/div>\s*<div class="k-actions">$/, "").endsWith(link), `${path}: the Play sale link`);
  }
  // Run the trusted swap script (never the fetched one) against a fake page and clock: it must show the full price from
  // the end on, whether the page loads after the end, stays open across it, or comes back from a hidden tab whose
  // timers the browser held back. Its timers wait between 0 and a day each.
  const run = (start, endsAt = ends) => {
    let clock = start;
    let timers = [];
    const listeners = {};
    const p = { dataset: { ends: endsAt, after }, textContent: sale };
    const FakeDate = class extends Date {
      static now() {
        return clock;
      }
    };
    vm.runInNewContext(saleScript, {
      document: { currentScript: { previousElementSibling: p } },
      Date: FakeDate,
      setTimeout: (fn, ms) => {
        assert(ms > 0 && ms <= 864e5, `swap script: a timer of ${ms} ms`);
        timers.push({ fn, at: clock + ms });
      },
      addEventListener: (type, fn) => (listeners[type] ??= []).push(fn),
    });
    return {
      p,
      // Move the clock; with fire, run the timers that are due (and any they set that are due too).
      to(ms, fire = true) {
        clock = ms;
        for (let due, n = 0; fire && (due = timers.filter((t) => t.at <= clock)).length; n++) {
          assert(n < 100, "swap script: its timers keep firing");
          timers = timers.filter((t) => t.at > clock);
          due.forEach((t) => t.fn());
        }
      },
      timers: () => timers.length,
      emit: (type) => (listeners[type] ?? []).forEach((fn) => fn()),
    };
  };
  const end = Date.parse(ends);
  const day = 864e5;
  {
    const page = run(end + 1);
    assert.equal(page.p.textContent, after, "swap script: a page loaded after the end shows the full price");
  }
  {
    const page = run(end - 3 * day);
    assert.equal(page.p.textContent, sale, "swap script: a page loaded before the end shows the sale price");
    page.to(end - 1);
    assert.equal(page.p.textContent, sale, "swap script: still the sale price just before the end");
    page.to(end + 2e3);
    assert.equal(page.p.textContent, after, "swap script: an open page switches at the end by its timer");
  }
  {
    const page = run(end - day, "not a date");
    assert.equal(page.timers(), 0, "swap script: no timer for an unreadable end date");
    assert.equal(page.p.textContent, sale, "swap script: an unreadable end date leaves the line as built");
  }
  for (const type of ["visibilitychange", "pageshow"]) {
    const page = run(end - day);
    page.to(end + 60e3, false);
    assert.equal(page.p.textContent, sale, `swap script: timers held back in a hidden tab (${type} case)`);
    page.emit(type);
    assert.equal(page.p.textContent, after, `swap script: ${type} after the end shows the full price`);
  }
  console.log("PASS the Play sale line and link above the Keepsies badge");
}
assert(
  (await load("/games/keepsies/")).includes('<p class="purchase-note">Set 1 is yours to keep. Pay once for every set to come.</p>'),
  "/games/keepsies/: the pay once promise under the badge",
);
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
