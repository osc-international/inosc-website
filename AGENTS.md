# AGENTS.md

Static Eleventy 3 site for INOSC. No backend, database, or test suite. `README.md` documents content conventions, migration decisions, and launch caveats; this file covers what to know before changing code.

## Commands

- Install: `PUPPETEER_SKIP_DOWNLOAD=true npm ci` (Node >= 22; npm only, `package-lock.json` is committed; CI uses Node 22).
- Dev server: `npm start` → `http://localhost:8080` (rebuilds CSS/JS and includes drafts).
- Verify changes: `npm run typecheck && npm run build && npm run check`. `check` inspects the existing `dist/` only and does not build. There is no lint script.
- Accessibility: `npm run test:a11y` (builds with `ELEVENTY_ENV=test`, starts its own server on port 8080, runs `pa11y-ci`; needs a Chrome install and a free port 8080).
- Brand assets: `npm run brand:assets` regenerates favicons, transparent logo variants, and the default Open Graph image.
- Legacy import: `npm run import:wordpress -- --source /path/to/source.json` (or omit `--source` to fetch live WordPress).

## Build pipeline and generated files

- Node-side TypeScript (Eleventy config, `_config`, `_data`, `scripts`) runs through `tsx`; browser scripts are bundled by esbuild. `tsconfig.json` typechecks Node code and `tsconfig.client.json` typechecks browser scripts. Eleventy does not natively load `.ts` data files, so `eleventy.config.ts` registers a `.ts` data extension using dynamic import through the tsx loader.
- Input is `src/`, output is `dist/`. `eleventy.config.ts` wires everything; most logic lives in `src/_config/`.
- On `eleventy.before`, `src/_config/events/build-css.ts` and `build-js.ts` run PostCSS/Tailwind and esbuild. They write generated files into `src/_includes/css/`, `src/_includes/scripts/`, and `dist/assets/`. These locations are gitignored; never edit them directly.
- Edit styles in `src/assets/css/` and scripts in `src/assets/scripts/` (TypeScript). `bundle/` entries are inlined/bundled by the `<head>` templates; `components/` entries are emitted standalone. A new local CSS file also has to be included in `src/_includes/head/css-inline.njk` to reach a page.
- Design tokens in `src/_data/designTokens/*.json` feed `tailwind.config.ts`; semantic colours live in `src/assets/css/global/base/variables.css`.
- `npm run build` starts with `clean`, deleting `dist/`, `src/_includes/css/`, and `src/_includes/scripts/`. `ELEVENTY_ENV=production` also enables HTML minification.
- `URL` drives canonical/feed/sitemap URLs (defaults to `http://localhost:8080`). `PATH_PREFIX` is applied after the build by `scripts/prefix-preview-urls.ts` to rewrite root-relative URLs (including redirect targets) for GitHub Pages project-site and PR-preview subpaths; without `PATH_PREFIX` the script is a no-op. `check-site.ts` reads the same `PATH_PREFIX`, so pass it to `npm run check` too when checking a prefixed build. `PREVIEW=true` marks a build as a PR preview (`noindex,nofollow`).

## Content and routing

- News posts: `src/content/news/*.md`, tagged `news`, layout `post.njk`, with an explicit historical `permalink: "/inosc/<slug>/"`. Collection is sorted newest first.
- Events: `src/content/events/*.md`. `src/content/events/events.json` supplies layout, tag, back link, and `/events/<slug>/` permalink, so event files only need front matter like title/date/location/description. The events page only shows upcoming events at build time.
- Static pages: `src/pages/` with permalinks that preserve old WordPress paths. Shared layouts live in `src/_layouts/` (aliases `base`, `page`, `post`).
- Shared data lives in `src/_data/` (`navigation.ts`, `meta.ts`, `oscs.ts`, `board.ts`, `partners.ts`, `redirects.ts`). Redirect entries render meta-refresh pages via `src/common/redirects.njk`; they are not server redirects.
- Sitemap/pa11y page selection uses the `showInSitemap` collection (all `src/**/*.{md,njk}`); set `excludeFromSitemap: true` to omit a page.
- Drafts (`draft: true`) are excluded from normal/production builds but included in serve/watch mode; `BUILD_DRAFTS` can force them in.
- Front-matter `image:` files and assets referenced outside HTML `<img>` (CSS backgrounds, OG images, feeds) rely on the explicit passthrough list in `eleventy.config.ts`. HTML/Markdown images are optimized by `@11ty/eleventy-img` into `dist/assets/images/optimized/`.

## Gotchas

- `npm run check` fails if any `<a href>` points back to `osc-international.com` (the retired WordPress site), if a local link/asset is missing, or if required generated files/sitemap targets are missing. Use relative links for internal pages.
- `import:wordpress` overwrites existing files in `src/content/news/` and downloads/recompresses images. Page drafts go to gitignored `scripts/page-drafts/` and do not overwrite `src/pages/`. Only run it deliberately; post-specific fixes live in `POST_PROCESSING` in that script.
- GitHub Pages publishes from the root of the `gh-pages` branch. `.github/workflows/deploy.yml` runs on pushes to `main` and replaces the branch root with `dist/` via `scripts/publish-pages.ts` while preserving `pr-preview/` and squashing to a single-commit snapshot. `.github/workflows/ci.yml` builds/checks PRs and, for same-repo PRs, uses pinned `rossjrw/pr-preview-action` to publish `pr-preview/pr-<number>/`, maintain its sticky comment, and remove it when the PR closes. Both workflows share the `gh-pages-publish` concurrency group. Fork PRs get build/check only. Preview deploy/removal commits are normal commits until the next production publish squashes the branch. Do not edit `gh-pages` by hand. Both workflows use npm; do not reintroduce Yarn/Corepack commands.
- Generated `pa11y.json` lives only in test builds and is produced by `src/common/pa11y.njk`; customize tested paths or ignores via `meta.tests.pa11y` in `src/_data/meta.ts`.
