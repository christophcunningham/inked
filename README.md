# Ink'd

A chronological RSS reader pulling from ~89 sources across wire services, broadcasters, investigative outlets, policy journals, science publications, and local press. No ads, no algorithms, no affiliations.

---

## What it is

Ink'd is a single HTML file that pulls live RSS feeds from 89 news sources and renders them as a clean chronological headline stream. Articles are cached locally for up to 3 days so content doesn't disappear as feeds roll over. Articles older than 10 months are filtered out globally.

It runs entirely in the browser. There is no backend, no database, no login. A Cloudflare Worker acts as a lightweight RSS proxy to handle cross-origin fetching. A service worker keeps the app on the device, so it opens instantly and works without a connection.

---

## Sources

| Outlet | Categories |
|---|---|
| AP News (via Bluesky) | Headlines · World |
| Reuters (via Bluesky) | Headlines · World · Business |
| BBC | Headlines · World |
| BBC Science | Tech & Science |
| Al Jazeera | Headlines · World |
| Deutsche Welle | Headlines · World |
| France 24 | Headlines · World |
| CBC | Headlines · World |
| PBS NewsHour (via Bluesky) | Headlines · US |
| Global Voices | World · Investigations |
| Semafor | World · Business |
| Bellingcat | World · War · Investigations |
| Foreign Policy | World |
| Foreign Affairs | World |
| The Economist | World · Business |
| Arab News | World |
| Middle East Eye | World |
| Tehran Times | World |
| Rest of World (via Bluesky) | World · Tech & Science · Business |
| Organized Crime and Corruption Reporting Project | World · Investigations |
| Institute for the Study of War (via Bluesky) | World · War |
| Kyiv Independent (via Bluesky) | World · War · Investigations |
| Defense One | World · War |
| Latinoamérica21 | World |
| Mada Masr | World · Investigations |
| L'Orient Today (via Bing News) | World |
| DiEM25 (via Bluesky) | Opinion |
| Novara Media | Opinion |
| China Digital Times | World |
| Le Monde (English) | World |
| Politico (via Bluesky) | US |
| The Hill | US |
| The Bulwark | US · Opinion |
| The American Prospect (via Bluesky) | US · Opinion · Investigations |
| The Nation | US · Opinion |
| NPR | Headlines · US |
| Unusual Whales | US · Business |
| Hell Gate | US |
| The City Reporter (via Bluesky) | US · Investigations |
| Savage Minds | Opinion |
| Drop Site | World · US · Investigations |
| New York Times | Headlines · US |
| Guardian | Headlines · World |
| Wall Street Journal | Headlines · US · Business |
| Financial Times | World · Business |
| El País | World |
| Der Spiegel | World |
| Globe and Mail | World |
| The Straits Times | World · Business |
| The Hankyoreh (via Bluesky) | World |
| Dawn (via Bing News) | World |
| Sahara Reporters | World · Investigations |
| The Japan Times | World |
| South China Morning Post | World · Business |
| The New Yorker | US |
| ProPublica | US · Investigations |
| The Intercept | US · Investigations |
| The Narwhal (via Bluesky) | World · Investigations · Climate & Health |
| The Breach (via Bluesky) | World · Investigations |
| 404 Media | Tech & Science · Investigations |
| Ars Technica | Tech & Science |
| MIT Technology Review | Tech & Science |
| New Scientist | Tech & Science |
| Quanta Magazine | Tech & Science |
| NASA | Tech & Science |
| Hacker News (via hnrss.org, 100+ points) | Tech & Science |
| The Register | Tech & Science |
| RT | World |
| Nieman Lab | Tech & Science |
| Hewa Network (via Bluesky) | World · Investigations |
| Business Insider | Business |
| Inside Climate News | Climate & Health · Investigations |
| Carbon Brief | Climate & Health · Tech & Science |
| Grist | Climate & Health |
| Mongabay | Climate & Health · World |
| KFF Health News | Climate & Health · US |
| Health Policy Watch | Climate & Health · World |
| STAT | Climate & Health · Tech & Science · Business |
| Scroll.in | World |
| The Indian Express | World |
| The Wire (India) | World |
| Daily Maverick | World · Investigations |
| Premium Times | World · Investigations |
| The Africa Report | World · Business |
| InSight Crime (via Bluesky) | World · Investigations |
| Buenos Aires Times | World |
| MercoPress (via Bing News) | World |
| Mexico News Daily | World |
| The New Humanitarian | World · War |

Outlets in `STATE_LINKED` (RT, Tehran Times, Arab News, Al Jazeera, The Straits Times) are labelled "state-linked" next to their stories: a government runs, funds or controls them without independent editorial control, based on the [State Media Monitor](https://statemediamonitor.com) and published ownership.

Paywalled outlets show an Internet Archive button, marked with its temple logo, that opens the newest copy on its Wayback Machine. It uses the article's address with tracking tags removed, because archives look pages up by exact address. Outlets marked `••` support in-app full-text reading where RSS content is available.

Some sources are fetched via their official Bluesky feeds, or Bing News, because their own feeds are gone or blocked for Cloudflare Worker IPs. The live Worker extracts the original article URL from the Bluesky post automatically. The Worker also passes along each story's photo, credit and caption when the feed has them; the Images tab uses these. Avoid Google News feeds: Google intermittently blocks the Worker. To see the raw response for any feed, add `&debug=1` to the Worker URL.

The Wall Street Journal pulls from four official section feeds (World, U.S., Politics, Business), shown as a single source. A story that appears in several sections is shown once.

The Economist pulls from four section feeds (Leaders, International, Business, Science & Technology) but appears as a single source throughout the app.

---

## Architecture

```
Browser (index.html)
    └── fetch(WORKER_URL?url=<rss_feed>)
            └── Cloudflare Worker (inked-worker.js)
                    └── fetch(<rss_feed>)
                            └── Parse RSS/Atom XML → JSON
                                    └── Return { status, items[] }
```

**`index.html`** — The entire front-end. Self-contained, no build step, no dependencies. Shows the 3-day localStorage cache immediately on open, then fetches all feeds in parallel and merges each one in as it arrives (deduplicated, sorted chronologically), rendering with lazy DOM loading (20 articles at a time as you scroll).

**`sw.js`** — The service worker (not the Cloudflare Worker). It keeps the app, fonts, recently viewed images and the last Almanac data on the device. Served from this repo like `index.html`, so it deploys with a normal push. When it finds a changed `index.html`, it shows the "new version of Ink'd is ready" banner only if the `<meta name="inked-version">` tag at the top of `index.html` has changed, so bump that tag with each release. A release that doesn't bump it still reaches everyone on their next open, just without the banner.

**`manifest.json`** — Web app manifest, so Android/Chrome can install Ink'd as a standalone app.

**`inked-worker.js`** — The Cloudflare Worker source code, included here for reference. This file is **not served from this repository** — it must be deployed separately via the Cloudflare Workers dashboard (see below). Cloudflare runs it on their infrastructure independently of this repo.

---

## Features

**Feed tab** — Chronological headline stream across all sources. Filter to a single source using the chip bar at the top. In the all-sources stream, when one outlet has three or more stories in a row, the first two show and the rest fold behind a "+N more" line. Stories dated in the future are left out. Tap a headline to open the article. Outlets with full RSS text show a `••` indicator and an inline **Read** button. Paywalled outlets show **Archive** and **Wayback** buttons. Swipe right on any article to flag it for later.

**Images tab** — Continuous photo grid pulling images from all RSS sources. Configurable column density (1 / 3 / 5 / 9). Tap any image to reveal the caption and article link. Header and footer collapse to slim frosted-glass bars when scrolling.

**Almanac tab** — A page of the day's conditions for your location, in the tradition of the farmers' almanac. It opens with a short written summary, then sets out the day in small charts rather than rows of numbers. Uses browser geolocation, or any city through **Change**, and remembers the last place in localStorage. All times are local to that place. On wide screens the page runs in two columns. Uses only free, no-key APIs and calculation on the device.

- **Summary** — The weather and where it is heading, rain or snow on the way, how much the days are lengthening or shortening, the Moon tonight, and any holiday today or tomorrow.
- **Severe Weather** — NWS active alerts for your location (US only). Hidden when there are none.
- **Weather** — Now, the next twelve hours and the next six days, with humidity, UV index, air quality and the day's rain or snow. °F/°C toggle, remembered. Powered by Open-Meteo.
- **Daylight** — The Sun's arc across the day with a marker for now, sunrise, solar noon and sunset, day length, first and last light (civil twilight) and golden hour.
- **Tonight's Sky** — An engraved Moon, drawn on a canvas in the page's own ink with its seas and craters in their real places and the right phase (turned over in the southern hemisphere). Then its rise and set times, the next new and full moons, a chart of when the Moon and the naked-eye planets are up tonight, where to look for the brightest two, and the evening's constellations.
- **Tides** — Today's tide curve with a marker for now, from the nearest NOAA CO-OPS station within 75 miles (US coasts only). Hidden inland.
- **Coming Up** — The next seven holidays, observances, meteor showers (and whether the Moon will spoil them), solstices, equinoxes, and new and full moons, in one list. Lunar New Year, Ramadan, Diwali and Hanukkah are hardcoded through 2030; US days show only for US locations.
- **The Season** — Vegetables and fruit in season this month and what is coming next month, plus birds, butterflies and whales on the move in your region (US only).

Positions of the Sun, Moon and planets come from the `Sky` object in `index.html`: the main terms of Meeus' lunar theory and JPL's approximate planetary elements. Checked against the astronomy-engine library, rise and set times agree within a minute at ordinary latitudes, and moon phases within three minutes through 2035.

**Categories** — Tabs above the source chips narrow the feed, the source chips and the Images tab to one kind of source: **Headlines · World · US · Business · Tech & Science · Climate & Health · Investigations · War · Opinion**. The choice is remembered. These come from each source's `themes` in `SOURCE_META`. In Settings you can hide any of them, and make your own from any sources you like; yours come first.

**Stylized feed** — An optional newspaper layout, off by default. Stories run in blocks, each with one large headline (and its photo, if there is one), mid-size stories beside it and the rest in ruled columns. On wider screens all of it sits on one grid, and each block takes as many stories as it has room for, so the columns end level wherever there are enough stories left. Large headlines rotate between sources: one that has had any of the last five is passed over while another is available. Among the rest, it is the story the most other outlets are also covering, judged by the uncommon words their headlines share; ties go to one with a photo, then the newest. The other stories run newest first down each column; to fill a gap, one that fits may be placed ahead of a slightly newer one. With **Group by category** on, the feed opens with a section for each category shown, then **More News** with everything else. A story appears only once, in the first section it fits.

**Settings** — Page color, header clocks (none to five; with none, the wordmark, date and time are centered), feed style, categories, and an A–Z list of all sources with country flags and story counts. Tap a row to switch a source on (green dot) or off (red dot, saved in localStorage), or its arrow to open the website. A source is marked **Not loading** after three refreshes in a row, over at least 30 minutes, return nothing from it.

**Flagged** — Save articles for later by swiping right (mobile) or using the hover flag button (desktop). Access via the flag icon in the footer. Swipe left on a flagged article to remove it.

**Fast startup** — Saved articles appear as soon as the app opens; fresh ones stream in source by source, so one slow feed never holds up the rest. If you've scrolled down while new articles arrive, the list stays put and a **↑ N new articles** button appears instead — tap it (or scroll back to the top) to see them.

**Pull to refresh** — On a touchscreen, pull down from the top of the Feed or Images tab. A drop of ink stretches out from under the header where your finger is; once it snaps loose, let go to refresh. It lands and spreads into a line along the header that reaches both edges when every source has answered. The refresh button shows the same line.

**Offline** — Once Ink'd has been opened online, it opens and works with no connection:

- The feed shows your saved articles (up to 3 days), and the header reads **offline** instead of **live**.
- `••` full-text articles can still be read in place — tapping the headline expands it. Tapping any other link explains it needs a connection and offers **Flag for later**.
- The Images tab shows the most recently viewed photos (up to 200).
- The Almanac shows the last saved weather and tides (tides stay accurate for a week). Everything else is calculated on the device. Severe weather alerts are not shown from old data.
- When the connection returns, the feed refreshes automatically.

**Search** — Filter the feed by keyword across headlines and full-text articles. Tap the search icon or press `S` on desktop.

**Page color** — Four options selectable from Settings: **Light** (warm off-white, default), **Dark** (deep warm dark), **Warm** (terracotta), and **Green** (after newspapers' tinted sports pages). Preference is saved in localStorage. The Images tab always renders in dark mode regardless of theme to preserve photo fidelity.

**Desktop keyboard shortcuts** —

| Key | Action |
|---|---|
| `F` | Feed |
| `G` | Images |
| `S` | Search |
| `A` | Almanac |
| `⇧F` | Flagged |
| `,` | Settings |

---

## Deployment

### 1. Deploy the Worker

The `inked-worker.js` file in this repo is the source code for the RSS proxy. You need to deploy it manually to Cloudflare Workers — it does not deploy automatically from GitHub.

- Go to [Cloudflare Workers](https://workers.cloudflare.com/) → Create → **Start with Hello World**
- Delete the placeholder code and paste the full contents of `inked-worker.js`
- Name it (e.g. `inked-worker`) and click **Deploy**
- Copy your Worker URL — it will look like `https://inked-worker.yourname.workers.dev`

> **Note:** Keep `inked-worker.js` in your repo as a reference copy, but it only runs when deployed through the Cloudflare Workers dashboard. Changes to the file in GitHub have no effect until you manually repaste and redeploy in the Workers editor.

### 2. Configure the HTML

Open `index.html` and update the Worker URL near the top of the script block:

```js
const WORKER_URL = 'https://inked-worker.yourname.workers.dev';
```

Also update the matching `<link rel="preconnect" href="…workers.dev">` in `<head>`, which opens the connection to the Worker early.

### 3. Deploy to Cloudflare Pages

- Push `index.html`, `sw.js`, `manifest.json`, `icon.png`, `favicon.ico`, `inked-worker.js`, and `README.md` to a GitHub repository
- Connect the repo to Cloudflare Pages (Workers & Pages → Create → Connect to Git)
- No build command needed — it's a static file
- Cloudflare will deploy to `your-project.pages.dev`

### 4. Add to Home Screen (iOS)

- Open the Pages URL in Safari
- Tap Share → Add to Home Screen
- Name it **Ink'd**
- Drop an `icon.png` (square, 512×512) in the repo root for a custom home screen icon

### 5. Add to Home Screen (Android)

- Open the Pages URL in Chrome
- Tap the browser menu → Add to Home Screen or Install App

---

## Adding or removing sources

All feeds are defined in the `FEEDS` array near the top of the script in `index.html`:

```js
{ id: 'unique_id', name: 'Display Name', url: 'https://feed.url/rss', home: 'https://outlet.com' }
```

Multiple entries can share the same `id` to merge feeds under a single source chip (e.g. The Economist pulls from four section feeds but appears as one). The sources page and filter bar deduplicate by `id` automatically.

When adding a new source, also add its geo and theme metadata in two places:

```js
// SOURCE_GEO — flag emoji and short geo code shown in Settings
SOURCE_GEO['my_id'] = { flag: '🇺🇸', geo: 'US' };

// SOURCE_META — region and theme tags; themes drive the built-in categories
// regions: americas | europe | middleeast | asia | global
// themes:  headlines | world | us | business | techscience | climatehealth | investigations | war | opinion
SOURCE_META['my_id'] = { regions: ['americas'], themes: ['us'] };
```

Outlets whose RSS includes full article text can be added to `FULL_TEXT_FEEDS`:

```js
const FULL_TEXT_FEEDS = new Set(['propublica', 'intercept', 'dropsite', ...]);
```

These will display a `••` indicator and a **Read** button that expands the article inline.

Paywalled outlets can be added to `PAYWALLED`:

```js
const PAYWALLED = new Set(['wsj', 'nyt', 'economist', 'ft', ...]);
```

Archive links drop everything after `?` in the article address. If you add an outlet that identifies stories that way (e.g. `?id=123`), adjust `cleanArticleUrl`.

---

## Caching

Articles are stored in `localStorage` for up to 3 days (2MB cap), and each source keeps its 50 newest (`MAX_PER_SOURCE`). This means:

- Articles load instantly on return visits from cache while fresh feeds fetch in the background
- Content doesn't disappear when it rolls off a feed's RSS window
- The cache trims automatically — oldest articles are removed first if the size limit is reached
- Articles older than 10 months are filtered out globally regardless of cache
- Cache is per-browser and per-device; clearing browser data will reset it

Source on/off preferences are stored separately in `localStorage` under `inked_disabled_sources` and persist across sessions. When each source last loaded is stored under `inked_source_status`, and the chosen category under `inked_theme_filter`. Hidden categories and your own are stored under `inked_categories`, the clocks under `inked-clock-prefs` and `inked_clock_count`, and the feed style under `inked_stylized_feed` and `inked_feed_grouped`. Almanac location is stored under `inked_almanac_location`. Temperature unit preference is stored under `inked_almanac_temp_unit`. Page color theme is stored under `inked_color_theme`. The time of the last successful refresh is stored under `inked_last_fetch`, and the last week of tide predictions under `inked_almanac_tides`.

### Service worker caches

`sw.js` keeps three caches (visible in browser dev tools under Application → Cache Storage):

| Cache | Contents | Strategy |
|---|---|---|
| `inked-shell` | `index.html`, `manifest.json`, icons | Served from the device instantly; a fresh copy is fetched in the background |
| `inked-runtime` | Google Fonts, Open-Meteo weather/sun, NOAA tides | Fonts: kept after first use. Almanac data: network first, saved copy when offline or slow (4s) |
| `inked-images` | Photos viewed in the Images tab | Kept after first view, newest 200 |

Feed requests to the Cloudflare Worker are not cached by the service worker — the app's own localStorage cache handles articles.

**Updates:** because the app is served from the device first, the first open after you deploy a new version still shows the previous one, with a **Reload** prompt at the bottom. Reloading (or the next launch) picks up the new version.

### Cloudflare cache

The Worker lets Cloudflare reuse each publisher's feed for 5 minutes (`FEED_CACHE_SECONDS` in `inked-worker.js`), so a refresh doesn't wait on slow publishers when someone nearby refreshed recently. New stories can appear up to that much later. Errors aren't cached. The Worker also sends only the parts of an article the app uses: its first image and, for the `FULL_TEXT_FEEDS` sources, the start of its text.

---

## License

GPL-3.0 — see [LICENSE](LICENSE) for details.

---

*Designed and built by [C. Cunningham](https://github.com/christophcunningham), 2026.*
