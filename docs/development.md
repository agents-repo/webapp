# Development Workflow

## Required Workflow

Before local implementation, follow `.github/CONTRIBUTING.md` **Required
Workflow**:

1. Open a tracking issue from `.github/ISSUE_TEMPLATE/` (except security
   vulnerabilities — see **Workflow exceptions** in `.github/CONTRIBUTING.md`).
2. Create a branch named `<prefix>/<issue-number>-<slug>` from latest `main`.
3. Push a scaffolding commit if needed, then open a draft pull request before
   implementation commits (`gh pr create --draft`). In `## Related Issues`,
   include `Closes #<issue-number>` for standard tasks, or follow the
   security-advisory format defined in the **Workflow exceptions** section of
   `.github/CONTRIBUTING.md` when applicable.
4. After validation passes, the developer manually marks the pull request ready
   for review. Agents MUST NOT mark pull requests ready for review.

See the organization [Required Workflow][org-rw] for shared norms.

## Toolchain

This project follows the pinned runtime declared in `.nvmrc` and `package.json`.
Use Corepack when possible so local npm matches CI.

```bash
nvm use
NODE_BIN="$(dirname "$(command -v node)")"
"$NODE_BIN/npm" install -g corepack@0.37.0 && hash -r
"$NODE_BIN/corepack" enable --install-directory "$NODE_BIN" npm
"$NODE_BIN/corepack" prepare npm@12.0.1 --activate
npm install
```

### Cursor Cloud

Cloud Agents use `.cursor/environment.json` and `.cursor/install.sh` (same
pinned Node/npm, then `HUSKY=0 npm ci`). `/exec-daemon/node` (Node 22) may
precede nvm on `PATH`; prepend the pinned Node bin before `npm run env:check`
and other scripts. The Vite dev server is the `webapp-dev` terminal on
`http://localhost:5173`. See the **Cursor Cloud environment** section in
`.github/copilot-instructions.md`.

### Install script approvals (npm 12)

npm 12 requires explicit approval for dependency install scripts. Approved
packages are listed in `package.json` `allowScripts`. CI verifies no unreviewed
scripts remain after `npm ci`.

When a dependency introduces install scripts:

```bash
npm install-scripts ls
npm install-scripts approve <name>@<version>
```

Commit the resulting `allowScripts` update with your dependency change.

## Local Validation

Run these checks before agent handoff and before a human marks the pull request
ready for review (agents: see the organization's
[Pre-ready agent handoff](https://github.com/agents-repo/.github/blob/main/CONTRIBUTING.md#pre-ready-agent-handoff)):

```bash
npm run env:check
npm run lint:all
npm run test
npm run typecheck
npm run build:pages
npm run test:crawl-files
```

For UI or accessibility changes, also run `npm run test:a11y` and `npm run a11y:ci`
after `build:pages`. For routing, registry integration, or modal flows, also run
`npm run test:e2e` locally (requires `npx playwright install chromium` once per
machine). E2E is not part of PR baseline CI — see [e2e-testing.md](e2e-testing.md).

PR baseline CI always runs `env:check`, `lint:all`, IDE-instruction sync,
typecheck, and unit tests. Chrome/`slides:check`, `og:check`, `agents:verify`, and
`build:pages` plus `test:crawl-files` run only when matching paths change
(organization [PR baseline extras](https://github.com/agents-repo/.github/blob/main/CONTRIBUTING.md#pr-baseline-extras-path-filters)).
Local handoff still uses the full command list above. Release, Pages deploy,
and Deploy Webapp keep Pages/crawl as the skip safety net. Do not add
`agents:verify` to those workflows. `agents:ci` is local-only (see
`.github/CONTRIBUTING.md`) and does not belong in CI workflows, including PR
baseline.

Use `npm run build` for a standard production build (includes `sitemap.xml` and
`robots.txt` via `vite-plugin-sitemap`). Use `npm run build:pages` when
validating the GitHub Pages output (adds per-route HTML injection, `.nojekyll`,
and `404.html`).

Accessibility expectations and validation details are documented in
[accessibility.md](accessibility.md).

Unit test conventions, coverage map, and the coverage backlog are documented in
[testing.md](testing.md). Playwright E2E conventions are in [e2e-testing.md](e2e-testing.md).

Deployment and release details are documented in [deployment.md](deployment.md).

Pre-commit hooks run `npm run lint:all` automatically through Husky.

`lint:all` includes `lint:workflows` ([actionlint](https://github.com/rhysd/actionlint)
on `.github/workflows/`). Run `npm run lint:workflows` before pushing workflow
changes. See the organization
[GitHub Actions workflow linting](https://github.com/agents-repo/.github/blob/main/CONTRIBUTING.md)
norm. When bumping `ACTIONLINT_VERSION` in `scripts/lint-workflows.mjs`, replace
`scripts/actionlint_<version>_checksums.txt` with the matching file from the
[actionlint GitHub release](https://github.com/rhysd/actionlint/releases) and
remove the previous version's checksums file. Keep the same pin across
organization repositories.

Workflows MUST set a top-level `permissions:` block (typically `contents: read`)
so CodeQL `actions/missing-workflow-permissions` stays clear. Raise permissions
on a job only when that job needs more (for example `pull-requests: read` on the
PR path-filter job). GitHub **default setup** CodeQL jobs cannot be retried from
the Actions UI when action download fails; push a commit on the task branch to
re-run them.

## SonarQube Cloud

For recurring ESLint/Sonar patterns and local duplication checks, see the
[org AI static-analysis guide](https://github.com/agents-repo/.github/blob/main/docs/ai-static-analysis-patterns.md)
(`npm run dup:check` runs in PR baseline CI; use `npm run dup:check:baseline` to refresh
`.jscpd-baseline.json` after intentional deduplication).

Automatic Analysis reads [`.sonarcloud.properties`](../.sonarcloud.properties)
on each push to the default branch or a pull request branch.

`sonar.sources` and `sonar.tests` must be disjoint directory lists (no
wildcards). `sonar.sources` is `src,public,scripts,docs` — not `.` — so the
Playwright tree (`e2e/`) and repo tooling tests (`test/`) are not nested under
sources. Co-located Vitest files under `src/` stay source. Do not add `e2e` or
`test` back under `sonar.sources`; Automatic Analysis fails with “Source and
test paths overlap”.

`sonar.exclusions` also covers SVG and source-map assets (`**/*.svg`,
`**/*.map`), including `public/favicon.svg`, `public/icons.svg`, and
`src/assets/logo/agents-repo-logo.svg`. `sonar.cpd.exclusions` covers
`src/test/` helpers, `src/test/fixtures/` catalog mocks, co-located
`*.test.ts` / `*.test.tsx` files, and the bilingual privacy policy content
files so duplicated production-shaped fixture data, repeated test setup, and
intentional parallel translations do not inflate copy-paste findings.
Co-located tests remain in `sonar.sources` for issue detection.

Coverage report paths (`sonar.javascript.lcov.reportPaths`) and other external
analyzer reports are unsupported under Automatic Analysis. Do not add them
while Automatic Analysis is on.

## Open Graph image generation

Two pipelines — see [seo.md — Open Graph images](seo.md#open-graph-images).

**Pages OG (phases 1–2):** committed JPEGs in `public/og-image.jpg` and
`public/og/` (home, packages index hub, docs hub). Human workflow:

```bash
npm run og:generate   # after pages template edits; commit JPEGs + .sha256 fingerprints
npm run og:check      # drift check (PR baseline when OG paths change)
```

**Package catalog OG (phase 3):** per detail route JPEGs under
`/og/packages/{namespace}/{packageId}.jpg`, generated during `npm run build:pages`
(not `og:generate`). Gitignored incremental cache:
`scripts/.generated/og-packages-cache/`. Template drift for catalog cards is checked
via `public/og/packages.template.sha256` when `og:check` runs.

Pages OG is **not** produced during `npm run build` or `npm run build:pages`.
Catalog OG **is** produced during `build:pages` / `prepare-pages-dist`.

See [seo.md](seo.md#open-graph-images) for meta-tag behavior and size guidance.

The cards embed the brand mark from `src/assets/logo/agents-repo-logo.svg`
(rasterized at generate time). The site-default fingerprint covers
`site-default-card.mjs` and shared render helpers; route fingerprints cover
`home-card.mjs`, `packages-card.mjs`, `docs-card.mjs`, and shared layout code;
`packages.template.sha256` covers package **catalog** card scripts and the brand logo
(same `hashFiles()` helper as other OG fingerprints; catalog detail JPEGs remain build-time only).
After logo or **pages** template edits, run `npm run og:generate` and commit all JPEGs and
fingerprints. The pre-commit hook runs `og:generate` and `og:check` when
`scripts/og/**`, `scripts/og-image.mjs`, or `src/assets/logo/agents-repo-logo.svg`
are staged, and re-stages `public/` OG artifacts.

### Third-party build tools (MIT project)

The webapp stays under the MIT [`LICENSE`](../LICENSE). OG generation uses
unmodified npm **devDependencies** only; they are not bundled into the browser
or shipped as application source:

| Package | License | Role |
| --- | --- | --- |
| `satori` | MPL-2.0 | JSX/CSS layout → SVG |
| `@resvg/resvg-js` | MPL-2.0 | SVG → PNG raster |
| `sharp` | Apache-2.0 | PNG → JPEG |
| `@fontsource/inter` | SIL OFL-1.1 | Bundled font files for Satori |

Using MPL-2.0 packages as build-time tools does not relicense this repository.
MPL obligations apply if you modify and distribute MPL-covered source — not for
running the published packages in Node. Generated JPEG bytes are project-owned
artifacts.

## Project Layout

- `src/` contains the React application
- `public/` contains static assets served directly by Vite
- `docs/` contains contributor-facing documentation
- `docs/testing.md` documents unit test conventions and the coverage backlog
- `docs/architecture/` contains architecture decision records, including the DDD boundary note
- `.github/` contains AI guidance, issue templates, and workflows
- `.vscode/` contains recommended workspace defaults

## GitHub repository Website field

Each agents-repo GitHub repository can use a stable page on agents-repo.org as
its **Website** URL. Slugs under `/repositories/` are **immutable** once
published — do not rename them; external links and GitHub Website fields depend
on these paths.

| GitHub repository | Canonical Website URL |
| --- | --- |
| `agents-repo/registry` | `https://agents-repo.org/repositories/registry` |
| `agents-repo/webapp` | `https://agents-repo.org/repositories/webapp` |
| `agents-repo/cli` | `https://agents-repo.org/repositories/cli` |
| `agents-repo/registry-proxy` | `https://agents-repo.org/repositories/registry-proxy` |
| `agents-repo/.github` | `https://agents-repo.org/repositories/github` |
| `agents-repo.github.io` (Pages deploy) | `https://agents-repo.org/repositories/github-pages` |

Manifest data lives in
`src/modules/site/application/repositories/repositoryManifest.ts`. Unknown
`/repositories/:slug` paths redirect client-side to `/repositories`.

## Site docs (`/docs`)

Public site docs are markdown files in `src/content/docs/` with YAML frontmatter
(`title`, `description`, `order`, `section`). At build time:

- Vite bundles content through `src/modules/site/application/docs/docsManifest.ts`
- `scripts/copy-doc-markdown.mjs` copies each file to `dist/docs/<slug>.md` and
  writes `dist/llms.txt` with absolute URLs

Add or edit a doc page by creating `src/content/docs/<slug>.md` and ensuring the
slug is unique. Cross-link other site docs with paths like `/docs/installing-packages`.
The in-app doc search indexes each page's title, description, and body text from
the same manifest as the sidebar. Run `npm run lint:md` on new content.

When CLI commands, install targets, or registry submission workflows change in
upstream repos, update the affected doc pages (especially `cli-commands`,
`install-targets`, `cli-doctor`, and `submitting-a-package`). The English
`cli-commands.md` matrix and the `es`, `pt-br`, and `pt-pt` copies must list
the same command names and aliases.

The [agents-repo/cli](https://github.com/agents-repo/cli) repository owns
`npm run check:docs-sync` (also part of that repo’s `lint:all`). After editing
any `cli-commands.md` locale file under `src/content/docs/` (English plus
`es/`, `pt-br/`, and `pt-pt/`), run it from a sibling CLI
checkout (or set `AGENTS_REPO_WEBAPP_ROOT` to this repository). Compare with
[agents-repo/cli `docs/npm-cli-parity.md`](https://github.com/agents-repo/cli/blob/main/docs/npm-cli-parity.md)
and [CLI development.md](https://github.com/agents-repo/cli/blob/main/docs/development.md).
PR baseline runs the same check when `cli-commands.md` paths (or the matcher /
`pr-baseline.yml`) change, after CLI `check:docs-sync` is on `main`.

## Styling

- App styling is authored in SCSS only.
- `src/styles/bootstrap-theme.scss` is the canonical Bootstrap customization entrypoint.
- `src/index.scss` and `src/App.scss` hold the base app styles.
- Do not add new `.css` entrypoints for application styling.
- Prefer global, reusable Bootstrap Sass variables and theme tokens before
  introducing custom classes.
- Use custom classes only when the requirement cannot be represented with
  Bootstrap variables, shared utilities, or component-level props.

## Current UI State

Feature-area index (details in bullets below):

- Home and catalog landing — popular packages, search to `/packages`
- Packages index and namespace listings — filters, pagination, sort
- Package detail — latest-only detail page, GitHub link
- Header and navigation — color mode, install app, settings
- Docs and site pages — in-app documentation routes
- PWA and offline — service worker, install prompts

- The landing page shows a first slice of packages most downloaded in the last
  year (with catalog loading and source chrome) and **View all packages**
  links to `/packages`: one in the results heading row and a larger CTA below
  the package cards (or the empty-catalog message). The CLI quickstart section
  links to the curated **Start here** collection at
  `/packages/?collection=start-here` (no second package grid on Home). Catalog
  schema version is not shown on Home or Packages listings. Home search
  navigates to `/packages/?q=…`; an empty query stays on Home. `/packages` is
  the crawlable all-packages index (distinct heading from Home) with
  URL-backed search, download-window sort, filters, optional `collection`
  (for example `start-here`), and numbered pagination when more than 9 packages
  match (`page` in the query string, omitted on page 1).
  `/packages/:namespace` is the same search, sort, filters, and pagination,
  scoped to that namespace.
  `/packages/:namespace/:packageId` is the latest-only package detail page.
- Package card footer actions (CLI, Use in chat, Download, View) include short
  visible labels. **View** and the card title open the in-app package page.
  **View on GitHub** is on the detail page. Below Bootstrap `md` the labels stay visible and the footer
  may wrap. From `md` up the footer stays on one row (`flex-md-nowrap`) and
  labels stay collapsed at rest (icon-first), then expand on that control's
  hover, keyboard focus (`:focus-visible`), or while `aria-expanded` is true.
  Large tablets in the 2-column layout do not get hover; labels then appear on
  focus or after tap. jsdom tests assert the label text and footer wrap classes
  in the DOM, not the `md+` collapse.
- Search is client-side only. On `lg+`, it transitions from hero to sticky
   header on scroll; below `lg`, hero search stays visible because sticky header
   search is hidden.
- The header includes an icon-only Bootstrap-style color mode dropdown alongside
   page links on desktop, with light, dark, and auto choices shown in menu
   items. Auto follows system color preference and the selected value persists
   across reloads.
- The header includes an install-app control (download icon). Chromium browsers
   show **Install app** when `beforeinstallprompt` fires and may also show their
   address-bar install icon (the app does not call `preventDefault`). If the
   in-app `prompt()` call fails, the header control stays so the user can retry.
   Browsers without that event show **How to install this site**, which opens a
   short modal with platform steps and a link to Using the catalog. The control
   is hidden when the app is already installed, while Chromium is still waiting
   for install criteria, or in local `dev` without a production service worker.
- The header now includes a settings cog control next to color mode. It opens a
   website settings modal with two independent registry URL overrides:
  - **Registry base URL override** for catalog fetching (GitHub URLs
    auto-normalized to raw content, raw URLs and other base URLs used as-is).
  - **GitHub repository URL** for **View on GitHub** on package detail pages.
    GitHub-only; does not affect catalog fetching.
   Both overrides persist in localStorage and take precedence over build-time
   configuration. Reset to default clears both overrides.
- Major-version line refs (`1.x`, `v1.x`) in either override resolve to the
   latest stable registry release tag. Tag lists are fetched from registry-proxy
   `GET /tags` when the fetch source is a proxy URL, or from the GitHub tags API
   as a fallback for GitHub-only source URLs. When the default proxy fetch
   source is configured, browse `v2.x` aliases use the same proxy `/tags` listing
   as catalog fetch (not per-browser GitHub API calls). Tag lists are cached for
   1 hour in IndexedDB (`tags` store, database `agents-repo-webapp-registry`)
   keyed by repository identity (`owner/repo`). Alias re-resolution runs
   when the 24h catalog cache has expired, website settings change, the user
   chooses **Clear cache and reload catalog** in website settings, or a package
   index/detail URL is missing from the loaded catalog (one forced reload per
   session) — not on every route navigation. Resolution uses the `semver`
   package.
- The registry catalog loads once at app level via
   `RegistryCatalogProvider` (`presentation/catalog/`) and is reused when
   returning to catalog pages; settings changes trigger a forced reload that
   bypasses warm in-memory catalog cache and tag cache and also clears the
   package `detail.json` IndexedDB LRU. A `/packages/:namespace` or
   `/packages/:namespace/:packageId` path that is missing from the loaded
   catalog triggers the same forced catalog reload at most once per session
   (it does not clear detail or tag stores). Extra-segment `/packages/*`
   paths stay on not-found without that reload.
- The shared header uses a mobile-first navbar: below `lg` navigation is
  collapsed behind a hamburger toggle.
- Site docs use the same `lg` breakpoint: below `lg` the topic list is in a
  **Browse docs** Offcanvas and search stays above the article; from `lg` up
  the sticky sidebar shows search and topics.
- Header text destinations at `lg+` are Packages, Docs, About (dropdown), and
   Help Us, then the icon cluster (install, website settings, color mode). The
   brand wordmark is the Home link; it does not use selected-nav styling or
   `aria-current` (same pattern as GitHub / npm / MDN / React.dev). About,
   Community, and Contact are grouped under the About dropdown on large
   viewports and listed as flat links in the collapsed navbar. Repositories and
   legal pages stay in the footer.
- Header chrome remains intentionally dark across all modes, while page
   content (including cards) follows the selected color mode. Current-page
   header links use the dark-mode link/emphasis tint, not untinted `$primary`.
- Sticky header search is hidden below `lg`; from `lg` upward it appears in the
   middle region while brand stays left and page links stay right.
- Registry source configuration can be customized with Vite env vars:
   `VITE_REGISTRY_REPOSITORY_URL`, `VITE_REGISTRY_BASE_URL`,
   `VITE_REGISTRY_INDEX_PATH`, and `VITE_REGISTRY_GITHUB_REPOSITORY_URL`.
- Optional `VITE_SITE_URL` sets the canonical and Open Graph origin for SEO
   metadata during local `build:pages` previews (default:
   `https://agents-repo.org`). See [seo.md](seo.md).
- Optional `VITE_GTM_ID` sets the Google Tag Manager container ID for
   production analytics (default `GTM-57FJBZ7P` in `.env.production`). GTM
   loads only when `MODE === 'production'` **and** the user accepts analytics
   cookies — not in `npm run dev` or e2e builds (`MODE=e2e`). An invalid
   explicit `VITE_GTM_ID` disables analytics loading (no fallback container).
   See [privacy.md](privacy.md) and [seo.md](seo.md).
- Registry source URLs may be GitHub repository URLs, raw URLs, or other base
   URLs, but the resolved source must still provide the expected registry
   structure and a valid index payload at `VITE_REGISTRY_INDEX_PATH`
   (default `packages/index.json`).
- Default configured source is
   `https://registry.agents-repo.org?ref=v2.x`, which composes to
   `https://registry.agents-repo.org/packages/index.json?ref=v2.x`
   before major-version alias resolution. At catalog load time, `v2.x` resolves
   to the latest stable v2 release tag (for example `v2.0.0`).
- Package artifact URLs use namespaced paths:
   `packages/<namespace>/<package-id>/versions/<version>/<version>-<target>.zip`.
- Website settings modal shows catalog source status details, including updated
   date, package count, source URL, catalog schema version, and cache/failure tag.
- Registry catalog loading uses a 24h app-owned cache policy with conditional
   GET revalidation. While the catalog cache is still fresh, tag resolution and
   catalog network requests are skipped; resolved refs are inferred from the
   cached index URL. After the TTL expires the app re-resolves aliases, then
   sends `If-None-Match` and/or `If-Modified-Since` request headers. A `304 Not
   Modified` response resets the TTL with zero body downloaded; a `200` response
   stores the new payload and the updated `ETag`/`Last-Modified` headers.
   Service worker HTML navigations use NetworkFirst (1-day offline fallback).
   Same-origin static assets use a 7-day runtime cache. HTTP `Cache-Control`
   stays GitHub Pages defaults (typically `max-age=600`).
   Use in chat loads versioned `/pkg/` `instructions.json` and instruction
   markdown through the IndexedDB LRU (manifest max 64, markdown max 128).
   Version-pinned URLs skip the short TTL; latest/short-alias URLs use a 24h
   TTL. Repeat opens of the same cached URL skip the network. Failed loads are
   not cached. ZIP artifacts are not stored in IndexedDB.
- The styling and architecture decisions are documented in
   `docs/styling-and-technology.md` and `docs/architecture/ddd-decision.md`.

## Cache and PWA Validation

After changing cache or service worker behavior, validate locally with:

1. Start the app with `npm run dev`.
2. Open browser devtools and inspect Application > Storage and Service Workers.
3. Confirm first online load populates catalog and cache entries. Inspect
   Application > IndexedDB > `agents-repo-webapp-registry` (stores `catalog`,
   `package-detail`, `tags`, `chat-manifest`, `chat-markdown`) and confirm catalog
   envelopes contain `etag` or `lastModified` fields when the server returned
   those headers. Preferences (`theme`, `analytics-consent`, registry URL
   overrides) remain in Application > Local Storage.
4. Reload and confirm catalog can be served from app cache within 24h (no
   network request visible in the Network tab).
5. Force-expire the cache by editing `cachedAt` to `0` in the stored envelope
   (Application > IndexedDB > `agents-repo-webapp-registry` > `catalog`), then
   reload. Confirm the outgoing request
   carries `If-None-Match` and/or `If-Modified-Since` headers. If the server
   returns `304`, no response body should appear; `cachedAt` should be updated
   in storage. If the server returns `200`, the new payload and headers should
   be stored.
6. Simulate network failure for the index request and confirm stale cached
   catalog is used when available.
7. Simulate network failure with no cached catalog and confirm an error alert is
   shown.
8. For production service worker behavior, run `npm run build:pages && npm run
   preview` (Vite `dev` does not register the production worker). Verify the
   worker is active, Cache Storage includes `html-pages-cache` and
   `app-static-runtime-cache`, and a second load of `/` goes to the network (or
   GitHub Pages HTTP revalidation), not the precached SPA shell.
9. Open `/sitemap.xml` and `/robots.txt` in the same tab after the worker is
   active and confirm XML/text, not a redirect to the home SPA.

## PWA Install Validation

Validate install discoverability with a production build:

1. Run `npm run build:pages && npm run preview`.
2. Open the preview URL in a fresh Chromium profile or after clearing site data.
3. Confirm the browser can show its address-bar install icon, and that the
   header shows **Install app** once install criteria are met.
4. Click the header control and complete the browser install prompt.
5. Confirm the control disappears after install, or when reopening the app in
   standalone mode.
6. In Firefox desktop, confirm the header shows **How to install this site**,
   the modal explains that Firefox cannot install from the manifest, and the
   learn-more link opens Using the catalog. There is no native PWA install.

## Cache and Service Worker Reset

When debugging stale behavior, clear both layers before retesting:

1. In devtools Application tab, clear local storage for the app origin.
2. Clear Cache Storage entries for runtime caches.
3. Unregister the active service worker.
4. Hard reload the page.

## Pull Requests

Use the pull request template in `.github/pull_request_template.md`.
Keep changes scoped and document any UI or workflow impact clearly.

Checklist when opening the draft PR and before requesting review:

1. Complete the Required Workflow steps above (issue, branch, push, draft PR).
2. Choose the matching category: bug/inconsistency, spec change, feature
   proposal, or task/chore.
3. Documentation-only work uses the task/chore issue category and the `docs/`
   branch prefix.
4. Use the prefix that matches the work category:

   - `fix/` for bug or inconsistency
   - `spec/` for spec change
   - `feat/` for feature proposal
   - `chore/` for task or chore
   - `docs/` for documentation-only work

5. In `## Related Issues`, include a tracking reference: `Closes #<issue-number>`
   for standard tasks, or the security-advisory format defined in the
   **Workflow exceptions** section of `.github/CONTRIBUTING.md` when applicable.
6. Every PR targeting `main` MUST include a tracking reference.

Canonical cross-repo mapping:
[organization branch prefix reference](https://github.com/agents-repo/.github/blob/main/CONTRIBUTING.md#branch-prefix-reference).

[org-rw]: https://github.com/agents-repo/.github/blob/main/CONTRIBUTING.md#required-workflow
