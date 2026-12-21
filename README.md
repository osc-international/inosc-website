# INOSC website

Static website for the **International Network of Open Science & Scholarship Communities (INOSC)**: [osc-international.com](https://osc-international.com/).

It is built with [Eleventy (11ty)](https://www.11ty.dev/) and adapted from the setup used for the [OSC-NL website](https://codeberg.org/oscnl/pages) (Eleventy Excellent). The site is deployed to GitHub Pages with GitHub Actions.

## Stack

- Eleventy 3 with Nunjucks and Markdown
- Tailwind CSS / PostCSS, bundled and inlined at build time
- TypeScript for build configuration, data and scripts, run with `tsx` (typechecked with `tsc`)
- `@11ty/eleventy-img` for responsive images and `@11ty/eleventy-plugin-rss` for feeds
- npm (lockfile committed; no Yarn/Corepack required)
- GitHub Actions → GitHub Pages

## Local development

Requirements: Node.js 22 or newer (CI uses Node 22) and npm.

```bash
PUPPETEER_SKIP_DOWNLOAD=true npm ci
npm start
```

The dev server runs at `http://localhost:8080`. Other useful commands:

```bash
# Production build (URL defaults to http://localhost:8080)
URL=https://osc-international.com npm run build

# Typecheck Node-side and browser TypeScript
npm run typecheck

# Verify local links/assets, the sitemap and required output files
npm run check

# Optional accessibility test (starts its own test server; needs a browser setup)
npm run test:a11y

# Regenerate favicons, transparent logo variants and the default Open Graph image
npm run brand:assets
```

## What is on the site

Migrated from the old WordPress site (central INOSC pages and posts in the **INOSC** category only):

| Page | URL |
| --- | --- |
| Home | `/` |
| INOSC News (paginated, 53 posts) | `/inosc-news/`, `/inosc-news/page/2/`, … |
| Individual news posts | `/inosc/<slug>/` (unchanged old URLs) |
| Events (curated Markdown events) | `/events/` |
| OSC Worldwide map and directory | `/oscww/` (map also on the home page) |
| Vision & Mission | `/vision-mission/` |
| Start your own OSC | `/start-your-own-osc/` |
| INOSC Board | `/inosc-board/` |
| Code of conduct | `/code-of-conduct/` |
| Contact | `/contact/` |
| Privacy statement | `/inosc-privacy-statement/` |
| Terms & conditions | `/inosc-terms-and-conditions/` |

Legacy redirects are generated for `/my-calendar/` → `/events/`, `/code-of-conduct-2/` → `/code-of-conduct/` and `/category/inosc/` → `/inosc-news/`.

Intentionally **not** migrated: `/members/` and member profiles, login/registration/account pages, individual OSC microsites, and local-OSC-only news posts. The OSC Worldwide directory links to each community's own external website where one is known. Three redirects and the 404 page replace some old URLs; other retired URLs return the custom 404 page.

## Editing content

### News

Add a Markdown file to `src/content/news/`:

```md
---
title: "Post title"
date: 2026-12-01
permalink: "/inosc/my-post-slug/"
description: "Short summary used on cards, in search results and social metadata."
image: "/assets/images/news/my-post-image.jpg" # optional
imageAlt: "Description of the image"
tags:
  - news
categories:
  - INOSC
  - "OSC Example" # optional label from the old site; shown as a non-linked badge
layout: post.njk
---

Post body in Markdown…
```

- The collection is sorted newest first automatically.
- `permalink` keeps historical `/inosc/<slug>/` URLs stable for imported posts.
- Images can live in `src/assets/images/news/`; HTML images are optimised automatically. Images referenced in front matter (`image`) are copied as-is and should be reasonable web sizes.
- Posts stay in their original language. There is no automatic translation.

### Events

Events are curated Markdown files in `src/content/events/`. The directory data file supplies the layout, tags and back link, so an event only needs:

```md
---
title: "Event name"
date: 2027-03-11T15:00:00
location: "Utrecht / Online"
permalink: "/events/my-event-slug/"
description: "Short summary for the events list."
---

Event details…
```

The `/events/` page shows events whose date is in the future. Because this is a static site, an event drops off the list after the next build/deploy once its start date has passed. There are no events in the repository at the moment, so the page displays a friendly empty state until the first event is added.

### Pages and site data

- Static pages live in `src/pages/` (permalinks preserve the old paths). Shared page layout: `src/_layouts/page.njk`.
- Navigation: `src/_data/navigation.ts`
- Site metadata/contact email: `src/_data/meta.ts`
- OSC Worldwide entries: `src/_data/oscs.ts` — `{name, short, flag?, url, logo, country, location}`. Entries with `url: null` render as plain text so there are no links to removed INOSC-hosted OSC pages. `flag`/`icon` values are kept in the data but not rendered, to avoid inconsistent emoji flag support across operating systems. Each entry needs a canonical `country` and a `location: {label, lat, lng, approximate?}` for the world map; map clusters only combine communities within the same country. `lat`/`lng` are city coordinates, or an approximate position for country-wide and region-wide communities (`approximate: true`). Missing or invalid countries or locations fail the build.
- OSC world map: `src/_includes/partials/osc-map.njk`, `src/assets/css/local/osc-map.css` and `src/assets/scripts/components/osc-map.ts`. The land outline in `src/assets/images/template/world-map.svg` is derived from public-domain [Natural Earth](https://www.naturalearthdata.com/) 1:50m land data (simplified), using an equirectangular projection cropped to 78°N–58°S. The projection constants live in `src/_data/oscs.ts`; keep them in sync with the SVG and CSS aspect ratio if the map extent ever changes. The map renders this outline through a canvas-sized SVG whose `viewBox` follows pan and zoom, so the land stays sharp without scaling a giant masked layer. Map zoom is capped at a regional scale; clusters that can split zoom in on click, while clusters that cannot split within that limit fan out their communities as individual markers on hover (or on tap/keyboard activation) around the bubble instead. Nearby country clusters are offset slightly at low zoom so the bubbles stay clickable, with leader lines back to their true community centroids. Hovering or focusing markers and clusters shows a tooltip naming the communities; selecting a marker keeps its tooltip visible and pins any fanned-out group open while its details are shown. Double-clicking empty map space zooms in around the pointer. Fan-out and collapse are animated and respect `prefers-reduced-motion`. No tiles or external requests are used.
- OSC logos: `src/assets/images/osc-logos/`, one file per community named from its directory slug. Logos for the Netherlands entries come from the official [OSC NL logos page](https://oscnl.codeberg.page/logos/) (SVGs, plus the network PNG); the other logos were extracted from the INOSC *OSC Style Guide* PDF as transparent PNGs. OSC logos are CC BY-ND and should not be recoloured or modified. The folder is copied as-is (SVGs are not rasterised through the image pipeline).
- Board members: `src/_data/board.ts` and images in `src/assets/images/board/`
- Partners: `src/_data/partners.ts` and logos in `src/assets/images/partners/`
- Redirects: `src/_data/redirects.ts` and `src/common/redirects.njk`

## WordPress migration

`scripts/import-wordpress.ts` was used to migrate the 53 posts in the INOSC category and drafted the central text pages. It uses the public WordPress REST API (`https://osc-international.com/wp-json/wp/v2/`) and can also read a cached source snapshot:

```bash
# Fetch live from WordPress, download/optimise referenced images and regenerate posts
npm run import:wordpress

# Or reuse a cached source JSON file (created from the same REST endpoints)
npm run import:wordpress -- --source /path/to/source.json
```

The script:

- imports only posts in category `1` (`INOSC`), preserving `/inosc/<slug>/` permalinks;
- downloads and recompresses referenced images into `src/assets/images/news/` (max width 1400px);
- removes links to retired INOSC-hosted pages (keeps the anchor text), and externalises confirmed moved OSCs (`osc-amsterdam`, `osc-torino`, OSC-NL);
- writes page drafts to `scripts/page-drafts/` and a report to `scripts/import-report.json` (both gitignored). The page drafts are a starting point only; the live pages in `src/pages/` have been editorially reviewed and are not overwritten by the importer.

Known data issues in the old site that the importer accounts for: the live WordPress homepage was returning HTTP 500 during migration (the homepage was rebuilt from the archived December 2026 snapshot plus the REST content), its events page rendered a raw `[my_calendar]` shortcode, and the lists had inconsistent markup. The script is idempotent for posts/images; re-running it will overwrite manual post edits. Formatting corrections for specific posts live in `POST_PROCESSING` in the script.

## Design and brand assets

The design reuses the accessible layout, components, typography and interaction patterns of the OSC-NL site, with INOSC branding:

- Primary navy `#002060` (from the INOSC site) with blue/gold accents; light and dark colour schemes.
- Local Atkinson Hyperlegible body font and Red Hat Display heading font (`src/assets/fonts/`).
- INOSC logo variants generated from the official WordPress artwork:
  - `src/assets/images/inosc-logo.png` — source (opaque, from the old site)
  - `src/assets/images/inosc-logo-transparent.png` / `inosc-logo-white.png` — transparent recolours generated by `npm run brand:assets`
- Favicons and the default social card are generated by `scripts/generate-brand-assets.ts`.
- The video uses a click-to-load Vimeo facade (`src/assets/scripts/components/video-embed.ts`); without JavaScript the poster links to Vimeo.
- The partner strip is a CSS marquee that pauses on hover/focus and becomes a static wrapped list under `prefers-reduced-motion`.

`scripts/assets/RedHatDisplay.ttf` is bundled solely so sharp/librsvg can render text on the generated social card when no system fonts are installed.

## Deployment

Deployment is handled by `.github/workflows/deploy.yml` on every push to `main` (and manual runs):

1. install dependencies with `npm ci`,
2. configure GitHub Pages (provides the site base URL and project-site path prefix),
3. typecheck with `npm run typecheck`,
4. build with `npm run build` using that base URL and `PATH_PREFIX`,
5. verify links/files with `npm run check`,
6. publish `dist/` to the root of the `gh-pages` branch with `scripts/publish-pages.ts`.

GitHub Pages serves the site from the `gh-pages` branch. Its root is the production site; each same-repository pull request gets a preview under `/pr-preview/pr-<number>/` on the same site (for example `https://osc-international.com/pr-preview/pr-123/`, or the equivalent path on the `github.io` staging URL). Previews are built with the preview URL and `PATH_PREFIX`, and are marked `noindex,nofollow`; they are still publicly reachable by anyone with the URL.

`.github/workflows/ci.yml` builds and checks every pull request. For pull requests from branches in this repository it also publishes the checked build using [`rossjrw/pr-preview-action`](https://github.com/rossjrw/pr-preview-action) (pinned to v1.8.2), which updates a sticky comment with the preview URL and removes the preview when the PR closes. Pull requests from forks still get the build-and-check gate but no preview (their token is read-only). Preview and production publishes share a `gh-pages-publish` concurrency group. Production publishes replace `gh-pages` with a single-commit snapshot while preserving `pr-preview/`; preview deploy and cleanup commits are ordinary commits until the next production publish folds them into a new snapshot. Do not rely on old `<!-- inosc-pr-preview -->` comments from the previous custom publisher being updated.

### One-time repository setup

1. The workflows create the orphan `gh-pages` branch on their first publish. In **Settings → Pages**, set **Build and deployment → Source** to **Deploy from a branch**, branch `gh-pages`, folder `/(root)`. If the site is already live through the GitHub Actions source, publish `gh-pages` first and switch the source at cutover; do not push to `gh-pages` by hand, because production publishes replace the branch with a fresh snapshot.
2. Push to `main` or run the deploy workflow manually. Before a custom domain is set, the site is available at `https://osc-international.github.io/inosc-website/` (the workflow passes the Pages base path to Eleventy so assets, links and canonical URLs work under that subpath).
3. When ready for cutover, add `osc-international.com` under **Settings → Pages → Custom domain** and save. With branch publishing, GitHub stores the custom domain in a `CNAME` file at the root of `gh-pages`; the publish script reads the Pages setting and keeps that file in sync, so do not edit it on the branch. Preview builds stay under `/pr-preview/` on the same custom domain.
4. Configure DNS at the domain provider:

   | Type | Name | Value(s) |
   | --- | --- | --- |
   | A | `@` | `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` |
   | AAAA | `@` | `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153` |
   | CNAME | `www` | `osc-international.github.io` |

   Keep all existing MX and TXT records (email!) untouched. Lower TTLs in advance if possible. Remove any old A/AAAA/CNAME records for the website host once the new records are in place.
5. After DNS resolves, wait for GitHub to provision the TLS certificate, enable **Enforce HTTPS**, and verify that `www.osc-international.com` redirects to the apex (or whichever canonical host you choose).
6. Run the deploy workflow once more after custom-domain setup so canonical/Open Graph URLs and the sitemap use `https://osc-international.com`.

The old WordPress site can remain read-only for a short rollback window; do not delete its media/content until the new site and DNS have been verified.

## Editorial and launch checklist

Items that need confirmation from INOSC (not blocking a technical build, but important before/at launch):

- **Contact email:** the old site only exposed a form. `/contact/` currently uses the only published INOSC address, `privacy@osc-international.com` (from the privacy statement). Confirm a general contact address if one exists and update `src/_data/meta.ts` and `src/pages/contact.md`.
- **Start your own OSC:** the old page advertised the Winter/Spring 2025 incubator as closed, with a 2025 schedule. `src/pages/start-your-own-osc.md` now keeps the evergreen programme description, marks 2025 as closed and points to StartYourOSC.com and the contact page for the next edition. Replace with current dates/registration text when announced. Also check the `startyourosc.com` URL.
- **Code of conduct:** the WordPress site had two versions. `/code-of-conduct/` uses the existing linked version (v1.0); the newer `/code-of-conduct-2/` draft (which contains OSCA-specific wording and placeholders) was not migrated, and the old URL redirects to `/code-of-conduct/`. Confirm the canonical text.
- **Privacy statement and terms:** ported largely as-is from the old site. They still refer to accounts, membership, event registration and payments that the static site does not have. Have them reviewed/updated (data controller, contact, retention, cookies/analytics) before launch.
- **Stats on the home page:** “27 countries / 50 communities / 2,300+ members” are the claims shown on the old home page. The OSC Worldwide directory currently lists 22 countries and 40 entries (including the OSC-NL network). Verify the numbers and update `src/pages/index.njk`.
- **Board and partners:** names/order of the seven board members and the five partner logos/links were taken from the old site (reviewed 2026). Verify before launch; neither roles nor affiliations were published on the old board page, so none were invented.
- **OSC external links:** entries without an independent URL are intentionally unlinked. Please supply websites to replace: Egypt (`OSCE`), Ghana (`OSCG`), Estonia (`OSCE`), Galway (`OSCG`), Sheffield (`OSCS`), Sussex (`OSCS`), Nijmegen (`OSCN`), Parkstad (`OSCP`), Lisbon (`OSCL`), Madrid (`OSCM`), Umeå (`OSCU`), Victoria (`OSCV`), BioBío, Santiago, Pelotas (`OSCP`) and Peru (`OSCP`). Athens currently links to its LinkedIn page; verify that this is still the preferred destination. See `src/_data/oscs.ts`.
- **Events:** add current upcoming events to `src/content/events/` or confirm that the empty state is acceptable at launch (the old calendar page was broken).
- **Image alt text:** imported post images often had empty alt text in WordPress; captions from the old figures were retained, but a quick pass over key article images is recommended.
- **Redirects for retired pages:** `/members/` and individual OSC/auth pages intentionally have no redirects and will show the 404 page. If a softer landing is wanted for `/members/`, a redirect entry can be added to `src/_data/redirects.ts`.

## Licences and credits

- Code: ISC (OSC-NL / Eleventy Excellent) plus MIT (Cube Boilerplate) and SIL OFL (fonts). See [LICENSE.MD](LICENSE.MD).
- INOSC content and logos: CC BY 4.0 unless otherwise noted. All OSC logos are based on an original design by Anita Eerland; Netherlands community logos are from the [OSC NL logos page](https://oscnl.codeberg.page/logos/). OSC logos are CC BY-ND. Original INOSC website design and engineering by UltraProbaat, 2021–2026.
- Fonts: Red Hat Display and Atkinson Hyperlegible under the SIL Open Font License 1.1.
- World map outline: Natural Earth 1:50m land data (public domain).
- Third-party partner logos and images remain the property of their respective organisations.
