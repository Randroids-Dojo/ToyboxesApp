import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { games, keepsies, site, playUrl } from "../src/games.mjs";

const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const json = (data) => JSON.stringify(data).replace(/</g, "\\u003c");
const asset = (g, name) => `/assets/${g.slug}/${name}`;
const gamePath = (g) => `/games/${g.slug}/`;
const photo = (
  g,
  file,
  alt,
  { eager = false, sizes = "(min-width: 850px) 560px, 100vw" } = {},
) =>
  `<img src="${asset(g, `${file}-960.webp`)}" srcset="${asset(g, `${file}-960.webp`)} 960w, ${asset(g, `${file}-1280.webp`)} 1280w, ${asset(g, `${file}.webp`)} 1920w" sizes="${sizes}" width="1920" height="1080" alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
const play = (g, placement) =>
  `<a class="play-link" href="${esc(playUrl(g, placement))}" aria-label="Get ${esc(g.name)} on Google Play"><img src="/assets/google-play-badge.png" width="646" height="250" alt="Get it on Google Play"></a>`;
/* Keepsies: out now, so its pages lead to the game on the web and on Google Play. */
const K = keepsies;
const kPath = gamePath(K);
const kAsset = (name) => `/assets/keepsies/${name}`;
const waitlistPrivacy = `${kPath}waitlist-privacy/`;
/** A real phone capture from the game, 600 wide with a 300 wide variant. */
const phoneShot = (file, alt) =>
  `<img src="${kAsset(`${file}-300.webp`)}" srcset="${kAsset(`${file}-300.webp`)} 300w, ${kAsset(`${file}.webp`)} 600w" sizes="(min-width: 760px) 250px, 44vw" width="600" height="1298" alt="${esc(alt)}" loading="lazy" decoding="async">`;
/** Real card faces fanned out of the sealed pack. Pure CSS motion, all visible without JavaScript. */
const cardFan = ({ eager = false } = {}) =>
  `<div class="k-stage">${K.fan.map(([file, alt], i) => `<img class="k-card k-card-${i + 1}" src="${kAsset(`${file}.webp`)}" width="360" height="504" alt="${esc(alt)}" ${eager ? "" : 'loading="lazy" '}decoding="async">`).join("")}<img class="k-pack" src="${kAsset("sealed-pack-art.webp")}" width="400" height="622" alt="A sealed Keepsies pack in purple foil with a gold paw print." ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></div>`;
// One App Store badge per page, first in the store lineup.
const kActions = (placement) => {
  const android = play(K, placement);
  const stores = placement === "details" ? android :
    `<span class="k-stores"><a href="${esc(K.appStore)}" aria-label="Download Keepsies on the App Store"><img src="/assets/app-store.svg" width="120" height="40" alt="Download on the App Store"></a>${android}</span>`;
  return `<div class="k-actions"><a class="k-play" href="${esc(K.play)}">Play now</a>${stores}</div>`;
};
const kFacts = `<ul class="k-facts">${K.facts.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>`;
const keepsiesBand = () =>
  `<section class="keepsies-band wrap" id="keepsies" aria-labelledby="keepsies-heading">
    <div class="k-head">
      <p class="k-eyebrow"><img src="${kAsset(K.icon)}" width="44" height="44" alt="">On iPhone and iPad</p>
      <h2 id="keepsies-heading"><a href="${kPath}">Keepsies</a></h2>
    </div>
    ${cardFan({ eager: true })}
    <div class="k-body">
      <p class="k-hook">${esc(K.hook)}</p>
      ${kActions("home")}
      <p class="k-lines">Rip open packs of numbered animal cards. Put three on the line against a friend. Win, and take one of theirs.</p>
      ${kFacts}
      <p class="k-links"><a class="k-inside" href="${kPath}">See what’s inside Keepsies</a><a class="k-inside" href="${kPath}#music-video">Watch the music video</a></p>
    </div>
  </section>`;
/**
 * The launch music video. Without JavaScript it is a link to YouTube around a still kept on this site;
 * site.js swaps in YouTube's privacy-enhanced player when it is pressed. Nothing loads from YouTube before that.
 */
const kVideoUrl = `https://www.youtube.com/watch?v=${K.video.id}`;
const kVideo = () =>
  `<section class="k-video wrap" id="music-video" aria-labelledby="video-heading"><p class="k-video-kicker">The Keepsies music video</p><h2 id="video-heading">${esc(K.video.title)}</h2><a class="k-video-frame" href="${kVideoUrl}" data-video="${K.video.id}" data-title="${esc(K.video.youtubeTitle)}" aria-label="Play ${esc(K.video.youtubeTitle)}"><img src="${kAsset("music-video-640.webp")}" srcset="${kAsset("music-video-640.webp")} 640w, ${kAsset("music-video.webp")} 1280w" sizes="(min-width: 1100px) 960px, 92vw" width="1280" height="720" alt="${esc(K.video.alt)}" loading="lazy" decoding="async"><span class="k-video-play" aria-hidden="true"></span></a></section>`;
const kVideoSchema = {
  "@type": "VideoObject",
  "@id": `${site}${kPath}#music-video`,
  name: K.video.youtubeTitle,
  description: "The official music video for Keepsies, a card game played for keeps.",
  thumbnailUrl: `${site}${kAsset("music-video.webp")}`,
  uploadDate: K.video.uploaded,
  duration: K.video.duration,
  url: kVideoUrl,
  embedUrl: `https://www.youtube.com/embed/${K.video.id}`,
  about: { "@id": `${site}${kPath}#game` },
  publisher: { "@id": `${site}/#organization` },
};
const kSchema = {
  "@type": ["VideoGame", "WebApplication"],
  "@id": `${site}${kPath}#game`,
  name: K.fullName,
  alternateName: K.name,
  url: `${site}${kPath}`,
  description: K.description,
  image: `${site}${kAsset("keepsies-share.jpg")}`,
  screenshot: K.beats.flatMap(([, , , shots]) => shots.map(([f]) => `${site}${kAsset(`${f}.webp`)}`)),
  operatingSystem: "Any",
  applicationCategory: "GameApplication",
  gamePlatform: ["Web browser", "Android"],
  genre: K.genre,
  playMode: "MultiPlayer",
  isAccessibleForFree: false,
  inLanguage: "en",
  publisher: { "@id": `${site}/#organization` },
  installUrl: `https://play.google.com/store/apps/details?id=${K.package}`,
  sameAs: [
    K.browser,
    `https://play.google.com/store/apps/details?id=${K.package}`,
  ],
};

const organization = {
  "@type": "Organization",
  "@id": `${site}/#organization`,
  name: "Toyboxes",
  legalName: "Randroid LLC",
  url: `${site}/`,
  logo: `${site}/assets/toyboxes-icon.png`,
  email: "support@toyboxes.app",
  sameAs: ["https://toyboxes.games/"],
};
const gameSchema = (g) => ({
  "@type": ["VideoGame", "MobileApplication"],
  "@id": `${site}${gamePath(g)}#game`,
  name: g.name,
  url: `${site}${gamePath(g)}`,
  description: g.intro,
  image: `${site}${asset(g, `${g.cover}.webp`)}`,
  screenshot: g.shots.map(([f]) => `${site}${asset(g, `${f}.webp`)}`),
  operatingSystem: "Android",
  applicationCategory: "GameApplication",
  genre: g.genre,
  playMode: "SinglePlayer",
  isAccessibleForFree: false,
  inLanguage: "en",
  publisher: { "@id": organization["@id"] },
  installUrl: `https://play.google.com/store/apps/details?id=${g.package}`,
  sameAs: [
    g.browser,
    `https://play.google.com/store/apps/details?id=${g.package}`,
  ],
});

function layout({
  path,
  title,
  description,
  content,
  image = "/assets/toyboxes-icon.png",
  schema = [],
  bodyClass = "",
  noindex = false,
}) {
  const deviceCredit = path === "/" ? " iPhone and iPad are trademarks of Apple Inc., registered in the U.S. and other countries." : "";
  const appleCredit = path === "/" || path === "/games/keepsies/"
    ? `<br><small>Apple, the Apple logo and App Store are trademarks of Apple Inc., registered in the U.S. and other countries.${deviceCredit}</small>`
    : "";
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="theme-color" content="#edf6ff">
  ${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${site}${path}">`}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Toyboxes">
  <meta property="og:locale" content="en_US">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${site}${path}">
  <meta property="og:image" content="${site}${image}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/toyboxes-icon.png">
  <link rel="preload" href="/assets/fonts/lilita-one.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/assets/fonts/atkinson-hyperlegible-next.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/styles.css">
  <script src="/site.js" defer></script>
  <script type="application/ld+json">${json({ "@context": "https://schema.org", "@graph": [organization, ...schema] })}</script>
</head>
<body class="${bodyClass}">
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header wrap">
    <a class="brand" href="/" aria-label="Toyboxes home"><img src="/favicon.svg" width="44" height="44" alt=""><span>Toyboxes</span></a>
    <nav aria-label="Main navigation"><a href="/#keepsies">Our games</a><a href="/support/"${path === "/support/" ? ' aria-current="page"' : ""}>Support</a><a class="town-nav" href="https://toyboxes.games/">Visit the town <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg></a></nav>
  </header>
  <main id="main" tabindex="-1">${content}</main>
  <footer class="site-footer wrap">
    <div><a class="brand" href="/"><img src="/favicon.svg" width="34" height="34" alt=""><span>Toyboxes</span></a><p>Little worlds, made to be played.</p><small>© ${new Date().getUTCFullYear()} Randroid LLC</small>${appleCredit}</div>
    <nav aria-label="Footer navigation"><a href="/#keepsies">Our games</a><a href="/support/">Support</a><a href="/privacy/">Privacy</a><a href="https://toyboxes.games/">Toyboxes town</a><a href="https://outgrown.toyboxes.app/">Toyboxes Outgrown, for teens and adults</a></nav>
  </footer>
</body>
</html>`;
}

function card(g) {
  return `<article class="game-card ${g.slug}">
    <div class="game-identity"><img class="app-icon" src="${asset(g, g.icon)}" width="64" height="64" alt=""><h3><a href="${gamePath(g)}">${esc(g.name)}</a></h3></div>
    <a class="card-image" href="${gamePath(g)}" aria-label="Explore ${esc(g.name)}">${photo(g, g.cover, g.coverAlt, { eager: true })}</a>
    <div class="card-copy">
      <div class="card-actions"><span>${esc(g.genre)}</span>${play(g, "home")}</div>
      <p>${esc(g.summary)}</p>
      <div class="card-links"><a class="text-link" href="${g.browser}">Play in your browser</a><a class="text-link" href="${gamePath(g)}">Explore the game</a></div>
    </div>
  </article>`;
}

const pages = new Map();
pages.set(
  "/",
  layout({
    path: "/",
    title: "Toyboxes | Original Games. No Ads. Just Play.",
    description:
      "Discover Toyboxes games for your web browser and Android: Joker’s Run arcade air combat and Perspective Opus, a musical 2D/3D puzzle platformer. Play in your browser, or buy once and play offline on Android. No ads or in-app purchases. Keepsies, a card game played for keeps, is out now.",
    schema: [
      {
        "@type": "WebSite",
        "@id": `${site}/#website`,
        name: "Toyboxes",
        url: `${site}/`,
        publisher: { "@id": organization["@id"] },
      },
      {
        "@type": "ItemList",
        name: "Toyboxes games",
        itemListElement: [...games, K].map((g, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: `${site}${gamePath(g)}`,
          name: g.name,
        })),
      },
    ],
    bodyClass: "home-page",
    content: `<section class="home-intro wrap">
    <h1>Little worlds.<br>Big adventures.</h1>
    <p class="intro-copy">In Keepsies, win a friend's card or lose yours.<br>Chase the ace or change your perspective.</p>
  </section>
  ${keepsiesBand()}
  <section class="games-section wrap" id="games" aria-labelledby="games-heading">
    <div class="games-heading">
      <div><h2 id="games-heading">Open a little world.</h2><span>In your browser and on Google Play</span></div>
      <div class="play-promise"><img src="/favicon.svg" width="92" height="92" alt=""><p>Buy once. Play offline.</p><span>Joker’s Run and Perspective Opus on Android. No ads. No in-app purchases.</span></div>
    </div>
    <div class="game-grid">${games.map(card).join("")}</div>
  </section>
  <section class="about-strip wrap" aria-labelledby="about-heading"><div><h2 id="about-heading">Made for the love of play.</h2><p>Toyboxes is an independent game label from Randroid LLC. We make small games with a clear idea at their heart: a flight worth mastering, a puzzle worth seeing differently.</p></div><p>Joker’s Run and Perspective Opus are paid downloads on Android. After installation, play them offline, without ads, in-app purchases or an account.</p></section>
  <aside class="town-strip wrap"><div><h2>There’s a whole town, too.</h2><p>Walk around, ride a go-kart and discover browser games in the Toyboxes town.</p></div><a class="button secondary" href="https://toyboxes.games/">Visit toyboxes.games</a></aside>
  <aside class="outgrown-strip wrap" aria-labelledby="outgrown-heading"><div><h2 id="outgrown-heading"><span>You grew up.</span> <span>So did our games.</span></h2><p>Toyboxes Outgrown is our label of original games for teens and adults.</p></div><a class="button outgrown-button" href="https://outgrown.toyboxes.app/">Visit Toyboxes Outgrown</a></aside>`,
  }),
);

function perspectiveDemo(g) {
  return `<section class="perspective-section wrap" aria-labelledby="perspective-heading"><div class="section-heading"><div><h2 id="perspective-heading">Same place. A new possibility.</h2><p>See the opening meadow on the 3D Stage and the 2D Score.</p></div><div class="view-switch" role="group" aria-label="Choose a perspective" hidden><button type="button" data-view="stage" aria-pressed="true" aria-controls="view-stage">3D Stage</button><button type="button" data-view="score" aria-pressed="false" aria-controls="view-score">2D Score</button></div></div><div class="perspective-views"><figure id="view-stage">${photo(g, "phone-01-overture-stage", g.coverAlt, { sizes: "(min-width: 1240px) 1180px, 100vw" })}<figcaption><strong>The 3D Stage.</strong> Depth is real. Move around obstacles to find another way through.</figcaption></figure><figure id="view-score">${photo(g, "phone-02-overture-score", g.shots[0][3], { sizes: "(min-width: 1240px) 1180px, 100vw" })}<figcaption><strong>The 2D Score.</strong> Depth disappears. Platforms at different distances line up into a path.</figcaption></figure></div></section>`;
}

for (const g of games) {
  const other = games.find((other) => other !== g);
  pages.set(
    gamePath(g),
    layout({
      path: gamePath(g),
      title: g.title,
      description: g.description,
      image: asset(g, `${g.cover}.webp`),
      bodyClass: `game-page ${g.slug}`,
      schema: [
        gameSchema(g),
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              name: "Toyboxes",
              item: `${site}/`,
            },
            {
              "@type": "ListItem",
              position: 2,
              name: g.name,
              item: `${site}${gamePath(g)}`,
            },
          ],
        },
      ],
      content: `<div class="wrap"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Our games</a><span aria-hidden="true">/</span><span aria-current="page">${esc(g.name)}</span></nav></div>
    <section class="game-hero wrap"><div class="game-hero-copy"><div class="genre-row"><img class="app-icon" src="${asset(g, g.icon)}" width="64" height="64" alt=""><p>${esc(g.genre)}<br><span>Android and web</span></p></div><h1>${esc(g.name)}</h1><p class="game-hook">${esc(g.hook)}</p><p>${esc(g.intro)}</p>${play(g, "hero")}<p class="purchase-note">Paid download on Android. No ads or in-app purchases. Or <a href="${g.browser}">play in your web browser</a>.</p></div><figure class="hero-gameplay">${photo(g, g.cover, g.coverAlt, { eager: true, sizes: "(min-width: 850px) 680px, 100vw" })}<figcaption>${g.slug === "jokers-run" ? "Lock on. Close the distance. Keep the fleet safe." : "A little note in a world waiting to be heard."}</figcaption></figure></section>
    <div class="game-facts wrap"><ul>${g.facts.map((f) => `<li>${esc(f)}</li>`).join("")}</ul><a href="${g.browser}">Try the browser version</a></div>
    ${g.slug === "perspective-opus" ? perspectiveDemo(g) : ""}
    <section class="features wrap" aria-label="Inside ${esc(g.name)}">${g.features.map(([title, copy]) => `<div><h2>${esc(title)}</h2><p>${esc(copy)}</p></div>`).join("")}</section>
    <section class="gallery-section wrap" aria-labelledby="screenshots-heading"><div class="section-heading"><h2 id="screenshots-heading">A look inside ${esc(g.name)}.</h2><span>Gameplay screenshots</span></div><div class="screenshot-grid">${g.shots.map(([f, title, copy, alt]) => `<figure><a href="${asset(g, `${f}.webp`)}" aria-label="View full screenshot: ${esc(title)}">${photo(g, f, alt, { sizes: "(min-width: 850px) 380px, 100vw" })}</a><figcaption><h3>${esc(title)}</h3><p>${esc(copy)}</p></figcaption></figure>`).join("")}</div></section>
    <section class="details-section wrap"><div><h2>Ready when you are.</h2><p>${esc(g.controls)}</p><p>Google Play has the current price and device availability for your region.</p>${play(g, "details")}<div class="support-links"><a href="mailto:support@toyboxes.app?subject=${encodeURIComponent(`${g.name} support`)}">Game support</a><a href="${g.privacy}">${esc(g.name)} privacy policy</a></div></div><div class="faq"><h2>Before you play</h2>${g.faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div></section>
    <aside class="other-game wrap"><div><p>Another little world to explore</p><h2><a href="${gamePath(other)}">${esc(other.name)}</a></h2><p>${esc(other.genre)}</p></div><a class="button secondary" href="${gamePath(other)}">Meet ${esc(other.name)}</a></aside>`,
    }),
  );
}

const kBeat = ([id, heading, lines, shots]) =>
  `<section class="k-beat k-beat-${shots.length}" aria-labelledby="beat-${id}"><div class="k-beat-copy"><h2 id="beat-${id}">${esc(heading)}</h2>${lines.map((l) => `<p>${esc(l)}</p>`).join("")}</div><div class="k-shots">${shots.map(([f, caption, alt]) => `<figure>${phoneShot(f, alt)}<figcaption>${esc(caption)}</figcaption></figure>`).join("")}</div></section>`;
pages.set(
  kPath,
  layout({
    path: kPath,
    title: K.title,
    description: K.description,
    image: kAsset("keepsies-share.jpg"),
    bodyClass: "game-page keepsies-page",
    schema: [
      kSchema,
      kVideoSchema,
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Toyboxes", item: `${site}/` },
          { "@type": "ListItem", position: 2, name: K.name, item: `${site}${kPath}` },
        ],
      },
    ],
    content: `<div class="wrap"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Our games</a><span aria-hidden="true">/</span><span aria-current="page">${esc(K.name)}</span></nav></div>
    <section class="keepsies-band k-hero wrap" aria-labelledby="keepsies-title"><div class="k-head"><p class="k-eyebrow"><img src="${kAsset(K.icon)}" width="44" height="44" alt="">Out now. Try it on the web.</p><h1 id="keepsies-title">${esc(K.name)}<span>Collect &amp; Battle</span></h1><p class="k-hook">${esc(K.hook)}</p></div>${cardFan({ eager: true })}<div class="k-body"><p class="k-lines">A card game you play for keeps. Rip open packs of numbered animal cards. Put three on the line against a friend. Win, and take one of theirs.</p>${kFacts}${kActions("hero")}<p class="purchase-note">On the web, you can play Set 1 before you pay. One payment there opens every set, now and to come.</p></div></section>
    ${kVideo()}
    <div class="k-beats wrap">${K.beats.map(kBeat).join("")}</div>
    <section class="details-section wrap"><div class="faq"><h2>Before you play</h2>${K.faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div><div class="k-join"><h2 id="join-heading">Get in on the first print.</h2>${kActions("details")}<p class="k-ask">Questions? Email <a href="mailto:support@toyboxes.app?subject=Keepsies">support@toyboxes.app</a>.</p></div></section>
    <aside class="other-game wrap"><div><p>More little worlds to explore</p><h2><a href="/#games">Our games</a></h2><p>${games.map((g) => esc(g.name)).join(" and ")}</p></div><a class="button secondary" href="/#games">See our games</a></aside>`,
  }),
);
pages.set(
  waitlistPrivacy,
  layout({
    path: waitlistPrivacy,
    title: "Keepsies Waitlist Privacy | Toyboxes",
    description:
      "What the Keepsies waitlist keeps: your email address and the time you joined, used only to invite you to Keepsies and deleted 30 days after the invite. Never sold or shared.",
    content: `<section class="prose wrap"><h1>Keepsies waitlist privacy</h1><p class="lead">One email address. One email.</p><p>The Keepsies waitlist on toyboxes.app is run by Randroid LLC. Keepsies is out now, so the waitlist form is gone from this site. This note covers addresses already on the list. Updated November 15, 2026.</p><h2>What we keep</h2><p>The email address you enter and the time you joined. Nothing else is stored with it. Signing up again with the same address keeps your first entry, so you are only on the list once.</p><h2>Why</h2><p>To email you an invite to Keepsies. That is the only email we send from the waitlist. No newsletter, no marketing list.</p><h2>Where it lives</h2><p>The waitlist is kept by Keepsies, Randroid LLC’s game, in its private database. When you sent the form, this website passed your address straight to Keepsies and kept no copy. The list is not public, and only Randroid LLC can read it. Keepsies runs on Vercel, the same provider that hosts this website, and keeps its data with Neon, its database provider. Like any web request, sending the form was processed by Vercel as described in our <a href="/privacy/">website privacy policy</a>.</p><h2>Never sold or shared</h2><p>We do not sell, rent or share waitlist addresses with anyone.</p><h2>How long we keep it</h2><p>We keep your address until you are invited, and delete it 30 days after the invite. To have it removed sooner, email <a href="mailto:support@toyboxes.app?subject=Keepsies%20waitlist">support@toyboxes.app</a> and tell us the address you used.</p><h2>Age</h2><p>Keepsies is for players 13 and older, and so is the waitlist.</p><h2>Contact</h2><p>For privacy questions, email <a href="mailto:support@toyboxes.app">support@toyboxes.app</a>.</p><p><a href="${kPath}">Back to Keepsies</a></p></section>`,
  }),
);
/* Where an old waitlist form still lands (api/waitlist.js). Not indexed and not in the sitemap. */
const waitlistResults = new Map([
  [
    `${kPath}joined/`,
    layout({
      path: `${kPath}joined/`,
      title: "You’re on the Keepsies Waitlist | Toyboxes",
      description: "You joined the Keepsies waitlist.",
      noindex: true,
      content: `<section class="prose wrap k-result"><img src="${kAsset(K.icon)}" width="88" height="88" alt=""><h1>You’re on the list.</h1><p class="lead">Keepsies is out now. You can play right away.</p><p>Changed your mind? Email <a href="mailto:support@toyboxes.app?subject=Keepsies%20waitlist">support@toyboxes.app</a> and we’ll take you off. See <a href="${waitlistPrivacy}">waitlist privacy</a>.</p><p><a class="button" href="${esc(K.play)}">Play now</a></p></section>`,
    }),
  ],
  [
    `${kPath}try-again/`,
    layout({
      path: `${kPath}try-again/`,
      title: "Keepsies Waitlist: Try Again | Toyboxes",
      description: "Your Keepsies waitlist signup did not go through.",
      noindex: true,
      content: `<section class="prose wrap k-result"><h1>That didn’t go through.</h1><p class="lead">Keepsies is out now, so you don’t need the waitlist.</p><p><a class="button" href="${esc(K.play)}">Play now</a></p><p><a href="${kPath}">Back to Keepsies</a></p></section>`,
    }),
  ],
]);

pages.set(
  "/support/",
  layout({
    path: "/support/",
    title: "Toyboxes Game Support | Joker’s Run, Perspective Opus & Keepsies",
    description:
      "Get help with Joker’s Run, Perspective Opus and Keepsies. Contact Toyboxes support, find game privacy policies, and learn about offline play, saved games and refunds.",
    content: `<section class="prose wrap"><h1>A little help?</h1><p class="lead">We’re here to help with Joker’s Run, Perspective Opus and Keepsies.</p><p>Email <a href="mailto:support@toyboxes.app">support@toyboxes.app</a>. Tell us the game, whether you play in an app or in a browser, your device model, its system version or browser, and what happened. A screenshot and the steps that led to the problem can help.</p><p>Please leave out passwords, sign-in codes, payment details and other sensitive information.</p><h2>Choose your game</h2><div class="support-games">${[...games, K].map((g) => `<div><h3><a href="${g === K ? kPath : gamePath(g)}">${esc(g.name)}</a></h3><p>${esc(g.genre)}</p><a href="mailto:support@toyboxes.app?subject=${encodeURIComponent(`${g.name} support`)}">Email about ${esc(g.name)}</a><br><a href="${g.privacy}">Game privacy policy</a></div>`).join("")}</div><h2>Playing offline</h2><p>Joker’s Run and Perspective Opus work offline on Android after installation. Downloading, reinstalling or updating an app needs an internet connection.</p><p>Keepsies works partly offline: once it has synced, you can practice, open the packs you hold and see your Set 1 binder. New packs and matches with friends need a connection.</p><h2>Your saved game</h2><p>In Joker’s Run and Perspective Opus, game progress, scores and settings are stored on your device. Clearing an app’s storage or uninstalling it can remove that data. Contact us before trying either step if you want help with a problem.</p><p>In Keepsies, signing up saves your cards to your account. A guest game closes after 3 days away, and its cards go with it.</p><h2>Purchases and refunds</h2><p>Joker’s Run and Perspective Opus are sold on Google Play. See <a href="https://support.google.com/googleplay/answer/2479637">Google Play’s refund help</a> for the available options.</p><p>Keepsies: if you paid on the web, write to <a href="mailto:support@toyboxes.app?subject=Keepsies%20refund">support@toyboxes.app</a>, or ask Link at <a href="https://support.link.com/">support.link.com</a>. If you live in the EU, Iceland, Liechtenstein, Norway or the UK, you can cancel a web purchase within 14 days of buying, for any reason, and get back everything you paid. If you ask Link, give “cooling off period” as the reason.</p><p>If you paid on Google Play within the last 48 hours, you can ask Google Play for a refund. After that, email support@toyboxes.app. For App Store purchases, ask Apple at <a href="https://reportaproblem.apple.com/">reportaproblem.apple.com</a>.</p></section>`,
  }),
);
pages.set(
  "/privacy/",
  layout({
    path: "/privacy/",
    title: "Toyboxes Website Privacy | toyboxes.app",
    description:
      "How the Toyboxes website handles web requests and support email, plus links to the privacy policies for Joker’s Run and Perspective Opus.",
    content: `<section class="prose wrap"><h1>Privacy</h1><p class="lead">The Toyboxes website and our games.</p><p>This website is published by Randroid LLC. Updated December 7, 2026.</p><h2>This website</h2><p>You can browse toyboxes.app without creating an account. We do not add advertising, analytics scripts or tracking cookies. Our hosting provider, Vercel, processes ordinary web requests, which may include your IP address, browser information and the pages requested, to serve and secure the site.</p><h2>The Keepsies music video</h2><p>The Keepsies page shows a still from our music video, stored on this site. Nothing loads from YouTube until you press play. Then the video plays from YouTube in its privacy-enhanced mode, YouTube may store data on your device, and Google’s privacy policy applies.</p><p>Google Play links contain campaign labels identifying this website, the game and the link’s placement. Links to play Keepsies in your browser carry labels identifying this website. These labels contain no personal identifier. When you follow an external link, that service’s own privacy practices apply.</p><h2>Support email</h2><p>If you email support@toyboxes.app, we receive your email address and the information you choose to send, and use them to respond to your request. Please do not send passwords or payment details.</p><h2>Keepsies waitlist</h2><p>If you joined the Keepsies waitlist, this website passed your email address to Keepsies, which keeps it and the time you joined, privately, to invite you. We never sell or share it. It is kept until you are invited and deleted 30 days after the invite, or sooner if you ask support@toyboxes.app. Read the <a href="${waitlistPrivacy}">Keepsies waitlist privacy note</a>.</p><h2>Game privacy policies</h2><p>Each game has its own privacy policy. Read the policy for your game:</p><ul>${games.map((g) => `<li><a href="${g.privacy}">${esc(g.name)} privacy policy</a> (covers ${esc(g.privacyCovers)})</li>`).join("")}</ul><h2>Contact</h2><p>For privacy questions, email <a href="mailto:support@toyboxes.app">support@toyboxes.app</a>.</p></section>`,
  }),
);

pages.set(
  "/games/poleline/privacy/",
  layout({
    path: "/games/poleline/privacy/",
    title: "PoleLine Privacy Policy | Toyboxes",
    description: "How PoleLine by Toyboxes handles local lap records, offline play, device backups and support requests on Android and iOS.",
    content: `<section class="prose wrap"><h1>PoleLine privacy policy</h1><p class="lead">Your laps stay on your device.</p><p>PoleLine is published by Randroid LLC under the Toyboxes brand. This policy applies to the native Android and iOS apps, package and bundle identifier <code>app.toyboxes.poleline</code>. Updated October 19, 2026.</p><h2>No data collection</h2><p>PoleLine does not collect or transmit personal information, device identifiers, location, gameplay data or diagnostics. It contains no advertising, analytics, tracking, accounts, social features or in-app purchases. The app does not contact a game server.</p><h2>Offline play and local records</h2><p>All circuits and gameplay are included with the app and work offline from the first launch. Lap records, drawn lines, tyre choices, ghost replays and settings are saved on your device. You can delete them using Settings, then Delete all local records. Clearing app storage or uninstalling also removes local progress.</p><h2>Device backups</h2><p>The Android app disables cloud backup and device-to-device transfer of its local game data. On iOS, device backups may include local app data according to your Apple settings. Toyboxes does not operate a cloud-save service or receive your backups.</p><h2>Purchases and external pages</h2><p>The app is a paid download. Store purchases and downloads are handled by Google Play or Apple, under their privacy policies. PoleLine does not receive payment details. If you choose to open this policy or contact support in another app, that browser, email service or store handles the resulting request. The game remains playable without opening any external page.</p><h2>Support</h2><p>If you email <a href="mailto:support@toyboxes.app">support@toyboxes.app</a>, we receive your email address and the information you choose to send, and use them to respond to your request. Do not send passwords or payment details.</p><h2>Children and privacy</h2><p>The same no-collection behaviour applies to every player. PoleLine does not ask for a name, age or contact information.</p><h2>Changes and contact</h2><p>Updates to this policy will appear on this page with a revised date. For privacy questions, contact <a href="mailto:support@toyboxes.app">support@toyboxes.app</a>. See the <a href="/privacy/">Toyboxes website privacy policy</a> for information about this website.</p></section>`,
  }),
);

pages.set(
  "/games/poleline/support/",
  layout({
    path: "/games/poleline/support/",
    title: "PoleLine Game Support | Toyboxes",
    description: "Get help with PoleLine on Android and iOS: drawing a lap, offline play, local records and contacting Toyboxes support.",
    content: `<section class="prose wrap"><h1>PoleLine support</h1><p class="lead">A little help finding your flow.</p><p>Email <a href="mailto:support@toyboxes.app?subject=PoleLine%20support">support@toyboxes.app</a> with your device model, Android or iOS version, and what happened. Please leave out passwords, payment details and other sensitive information.</p><h2>Drawing your first lap</h2><p>Start with Pocket Park. Choose a tyre, then draw from the chequered flag in the direction of the yellow arrows. Stay on the road and close the loop. You can lift your finger and continue from the purple tip. Race your line becomes available when the lap is complete.</p><h2>Zoom, undo and retry</h2><p>Pinch to zoom, or use the Zoom control to return to the line tip. Drag the grass to pan. Fit or Overview shows the whole circuit. Undo removes your last stroke. Clear starts the drawing over. After racing, Draw again lets you try a new line against your personal best ghost.</p><h2>Playing offline</h2><p>All 25 fictional circuits and gameplay are included with the paid download. The game works offline from its first launch, without an account, ads or in-app purchases. Downloading or updating through a store needs an internet connection.</p><h2>Your local records</h2><p>Lap records, ghosts and settings stay on your device. Clearing app storage, deleting records in Settings or uninstalling can remove them. Android cloud backup and device transfer are disabled. iOS device backups follow your Apple settings. Contact us before clearing data if you need help with a problem.</p><h2>Purchases</h2><p>Your store handles payment and refund requests. Include the store name when contacting support, and never send payment details.</p><p><a href="/games/poleline/privacy/">PoleLine privacy policy</a></p></section>`,
  }),
);

/* Option2 is only for invited testers so far, so search engines don't list this page and nothing links to it here.
   Its apps and their store pages do. Every line follows the code of the game: keep both in step. */
const option2Privacy = "/games/option2/privacy/";
const unlisted = new Map([
  [
    option2Privacy,
    layout({
      path: option2Privacy,
      title: "Option2 Privacy Policy | Toyboxes",
      description: "How Option2 by Toyboxes handles voice chat, names, accounts, IP addresses and server logs on the web, Android and iOS.",
      noindex: true,
      content: `<section class="prose wrap"><h1>Option2 privacy policy</h1><p class="lead">We never record your voice.</p><p>Option2 is published by Randroid LLC under the Toyboxes brand. This policy covers the web game and the native Android and iOS apps, package and bundle identifier <code>app.toyboxes.option2</code>. Updated December 30, 2026.</p><h2>In short</h2><ul><li>You can play as a guest, without an account. There are no ads, analytics or purchases. We do not track you, and we do not sell your data.</li><li>Your voice goes straight to players near you in the game. It does not pass through our server, and we do not record it.</li><li>Other players can see the name you type, and their devices can see your IP address.</li><li>The houses in the game remember who was there: the names that players typed, and what they did in the game.</li><li>Our server’s logs keep IP addresses for 30 days.</li></ul><h2>Your voice</h2><p>Option2 asks to use your microphone so that you can talk to other players. On a computer, the web game asks when you enter. On a phone, the web game and the apps ask when you first unmute. You can say no and still play and listen.</p><p>While you are unmuted, your voice is sent to players near you in the game, encrypted on the way. While you are muted, nobody hears you.</p><p>While you are unmuted, the microphone stays on, even when no player is near you. The game measures on your own device how loud you are, so that it can tell you when nobody can hear you. That measurement is not sent to anyone and not stored.</p><p>We do not listen to, record or store what you say. We cannot stop another player from recording what they hear, so please do not share anything private.</p><h2>Your name and what you do in the game</h2><p>You type a name to play. It can be any name, and it does not have to be your real one. Our server passes your name, your position and your moves on to the other players. It holds your position and moves in memory while you play. After a connection closes, the running world keeps your last confirmed position for up to 30 seconds, linked to a scrambled code of your guest key or your account identifier, so a quick reconnect can put you back. That position is not saved to the database. The game password you type is checked and not stored.</p><h2>What the houses remember</h2><p>The open world and every house that players begin are saved, so that they are still there the next time. We save this in a database on Google Cloud in the United States:</p><ul><li>The old newspapers on the wall and the trophies on the shelf: the date, the names that players typed, and what they did in that night, such as how many guests they threw out.</li><li>Who lives in a house: the names they typed, and a code for each of them. Your browser makes up a random secret key to recognize you by. Our server only saves a scrambled code of it, from which the key cannot be read.</li></ul><p>Everybody who comes into a house can read the names there, and the open world is open to everybody who plays. A house keeps the last 12 newspapers. A house is deleted when the last person who lives there takes it off their memory card. Until then we keep it, or until you ask us to delete it.</p><h2>Your account, if you make one</h2><p>In the web game you can make an account, so that you can open your houses on another device. You can sign in with a passkey, with your email address and a password, or with your Google account. The Android and iOS apps have no accounts.</p><p><strong>A passkey</strong> is your fingerprint, your face or the PIN of your device. We never receive those.</p><p><strong>Email or Google:</strong> Firebase Authentication, a service of Google, does the sign-in for us. Your password goes straight to Google, and our server never receives it. Google keeps your email address and a protected form of your password, and sends you the emails that confirm your address or reset your password. If you choose Google, your Google account shares your email address, your name, your profile picture and a number that stands for you with Firebase. Google also uses your IP address and information about your browser to prevent abuse.</p><p>Our server receives your email address from Google to check the sign-in, together with your name and picture if you chose Google. It does not save them, and we do not send you any other email. We do not use them for anything else. Two accounts are never joined because their email addresses match.</p><p>We save an account in the same database as the houses:</p><ul><li>A random number for your account, the username you choose, and whether you hide it. We also save a code of the username that makes names that look alike the same, so that nobody can pretend to be you.</li><li>For each passkey what we need to check it: its public key, its number, a random code that belongs to it, and how often it was used. For a passkey that you add from now on also when you added it and on what kind of device, such as an Android phone, so that you can tell your passkeys apart. The private key stays with you.</li><li>For email and Google: which of the two it is, and the number that Firebase gave you. For Google also a scrambled code of the number of your Google account. For two minutes we save a scrambled code of the sign-in, so that nobody can use it a second time. We also save when your older sign-ins at Firebase last ended, such as after a new password, so that we can end them in the game too.</li><li>To keep you signed in: a cookie in your browser, and a scrambled code of it in our database. They work for up to 14 days, or until you sign out. If you sign out everywhere, we also save which visits have to end. We clear that the next time that any account changes.</li><li>What your player wears, and which things to wear you found in the game, so that you have them on every device.</li></ul><p>When you make an account or sign in, the houses and the block list of your browser’s secret key go to that account. Other people who live in a house keep their place. We also save which guest cards signed in to your account, so that a block against one of them counts for the other too. Your username is above your head in the game, and on the newspapers and trophies of the houses you play in. If you hide it, you are called Player from then on.</p><p>We keep your account until you delete it, which you can do in the settings of the game. Then we delete the account, its ways to sign in, its block list and its open invitations, and the username is free again. A house is deleted when nobody lives there anymore. Newspapers and trophies in the open world and in houses where others still live keep the names that are on them, unless you ask us to remove yours. A passkey also stays on your own device until you remove it there. If you lose every way to sign in, we cannot let you back in, so add a second one.</p><p>When you delete your account or take email or Google off it, we also have your user deleted at Firebase. <a href="https://firebase.google.com/support/privacy">Google says</a> that it then removes that from its systems and backups within 180 days, and that it keeps the IP addresses of sign-ins for a few weeks. If you begin with email or Google and do not finish making an account, Firebase may still have your email address. Email us, and we delete it.</p><h2>Players you block, and invitations</h2><p>These are in the web game. They are kept in the same database as the houses.</p><ul><li><strong>Muting</strong> somebody only happens in your browser, and we do not save it.</li><li><strong>Blocking</strong> somebody saves a block with your list: the scrambled code of both of you, the name they had at that moment, and a random number that lets you undo it. It stays until you undo it. If the other player has no lasting guest key or account identifier, including older phone builds without a guest key, the block only lasts for that visit. We do not tell them that you blocked them. So that somebody you blocked cannot simply come back as a new guest, our server remembers for up to 12 hours which players came from the same internet connection. It keeps that only in memory, as a scrambled code.</li><li><strong>Staying off the invitation list</strong> is a choice that we save with your scrambled code. So is letting people invite you by your username while you are off the list, which is off until you turn it on. When somebody invites a username, we do not save the name they typed. For up to two minutes the running server keeps a random invitation number, the sender and house identifiers and an expiry time so the sender can take the offer back, even when nobody matched. Only an offer that reaches someone also keeps their identifier. After you decline, the server keeps both player identifiers in memory for five minutes to prevent repeat invitations. There is no saved username search or offer for someone who is away.</li><li><strong>An invitation by link</strong> saves a scrambled code of the link, who made it, and when it runs out. One person can use it, within a day. When somebody visits, we save their guest-key code or account identifier, who let them in and until when they can come back, normally a day. Older houses also remember the scrambled codes of guests who came back with the old kind of link. Your own messaging app sends the link, so we do not see whom you send it to. An invitation on the television stays only in the running server for up to two minutes.</li></ul><p>What has run out stops working at once. We remove it the next time that somebody uses the invitations or the door of that house.</p><h2>Your IP address</h2><p>An IP address is the number that lets devices find each other on the internet. It can show roughly where you are.</p><ul><li><strong>Other players:</strong> voice chat connects players’ devices directly, so the devices of others in the same world receive your IP address, even if you never unmute.</li><li><strong>Cloudflare:</strong> your device asks a Cloudflare server which address others can reach it at. If no direct connection works, a Cloudflare relay may pass your voice on. It stays encrypted, so the relay cannot listen.</li><li><strong>Our server:</strong> it runs on Google Cloud in the United States. For each visit, its logs keep your IP address, the time, the page requested and your browser or device type. We use them only to keep the game running, fix problems and prevent abuse. They are deleted automatically after 30 days.</li></ul><p>The privacy policies of <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare</a> and <a href="https://policies.google.com/privacy">Google</a> explain how they handle data.</p><h2>What stays on your device</h2><p>The apps remember your name and settings on your device. The web game remembers your settings and your secret key in your browser. If you clear them, we cannot recognize you as a guest anymore, and those houses do not come back by themselves. Houses in an account come back when you sign in. If your browser’s password manager has your name and the game password, the web game remembers that it does, so that you can walk right in. The password itself stays with the password manager. When the web game updates while you play, your browser also keeps your name and the game password for a moment, so that you come straight back in. Clear the app’s or website’s data, or uninstall the app, to delete them. The Android app is left out of cloud backups. On iOS, backups may include them, depending on your Apple settings.</p><h2>If you test the apps</h2><p>Google Play and Apple’s TestFlight handle downloads and test invitations under their own privacy policies. They may share crash reports, and any feedback you send, with us. We use those only to fix and improve the game.</p><h2>Your choices</h2><ul><li>Mute yourself at any time, or turn off the microphone for Option2 in your device or browser settings.</li><li>Leave the world to stop sharing your live position. The temporary reconnect position expires within 30 seconds.</li><li>Mute or block a player in the list of players, and undo it there.</li><li>Stay off the list of players who can be invited, in the same place.</li><li>Sign out, change or hide your username, or delete your account, in the settings of the web game.</li><li>Take a house off your memory card, on the television in the game, to stop living there.</li><li>Ask us what we hold about you, or ask us to delete it, also from old newspapers and trophies, at <a href="mailto:support@toyboxes.app?subject=Option2%20privacy">support@toyboxes.app</a>.</li></ul><h2>Support email</h2><p>If you email us, we receive your email address and what you choose to send. We use them only to answer you, and we delete them when you ask. Please do not send passwords or payment details.</p><h2>Age</h2><p>Option2 is for players 13 and older.</p><h2>Changes and contact</h2><p>Updates to this policy will appear on this page with a new date. For privacy questions, email <a href="mailto:support@toyboxes.app?subject=Option2%20privacy">support@toyboxes.app</a>.</p></section>`,
    }),
  ],
]);

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
await cp("public", "dist", { recursive: true });
for (const [path, html] of pages) {
  await mkdir(`dist${path}`, { recursive: true });
  await writeFile(`dist${path}index.html`, html);
}
for (const [path, html] of [...waitlistResults, ...unlisted]) {
  await mkdir(`dist${path}`, { recursive: true });
  await writeFile(`dist${path}index.html`, html);
}
await writeFile(
  "dist/404.html",
  layout({
    path: "/404.html",
    title: "Page Not Found | Toyboxes",
    description: "Find your next Toyboxes game.",
    noindex: true,
    content:
      '<section class="prose wrap"><h1>This box is empty.</h1><p>The page you’re looking for isn’t here.</p><a class="button" href="/">Find our games</a></section>',
  }),
);
await writeFile(
  "dist/robots.txt",
  `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`,
);
await writeFile(
  "dist/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...pages.keys()].map((path) => `  <url><loc>${site}${path}</loc></url>`).join("\n")}\n</urlset>\n`,
);
console.log(
  `Built ${pages.size} crawlable pages, a 404 page, robots.txt and sitemap.xml.`,
);
