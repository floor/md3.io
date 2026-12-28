# md3.io

The presentation site for mtrl. Uses the vlist.io stack and shared styles: Bun, Eta, Markdown, and vanilla TypeScript. Material components render inside isolated preview frames; site navigation and controls use plain HTML and CSS.

## Development

Install dependencies (including `material` from npm via `package.json` and `bun.lock`) and start the development server:

```sh
bun install
bun run dev
```

Open http://localhost:4300, or run it under pm2 with `pm2 start ecosystem.config.cjs`. `PORT` and `HOST` override the defaults. `bun run dev` rebuilds on its own: a change in `src/client`, `src/shared`, `styles` or `icons` rebuilds the site; a change in `server.ts` or `src/server` restarts the server. Reload the page to see the result.

```sh
bun run typecheck
bun test
bun run build
bun run test:browser
```

The browser check uses Playwright Chromium and writes screenshots to `analysis/browser/`. It runs `scripts/check-tabs-batches.ts`, which starts one `check-tabs` process per `CHECK_TABS_BATCH` components (a whole number from 1, otherwise 6) and waits for that process to exit before the next; `CHECK_TABS_ONLY_BATCH` runs a single batch by its index, counting from 1. Install its browser once with `bunx playwright install chromium` if needed. To serve a built site, run `bun start`.

### Material bumps

- `bun run bump:material [version]` installs a published `material` release from npm, resyncs sizes, heap budgets and the theme generator fixture, and runs the bump checks.
- `bun run material:rc <tarball: https URL | path> [--base main|next] [--commit <sha>] [--agent "<model> · <role>"] [--no-local] [--no-gates]` prepares the final bump commit from a release candidate tarball before npm publish (snapshotting and validating the archive, unpacking it for local preview on ports 4300 and 4301, writing `bun.lock` with the tarball's sha512 integrity, syncing data, opening a draft PR, and running the four gates). `MATERIAL_RC_VERIFY_HEAD=<sha> bun run material:rc --verify <version>` fails closed and checks that npm's published `dist.integrity` matches the registry-form `bun.lock` at that exact fetched head on `chore/material-<version>`.

`bun run docs:check` (part of `test:browser`) checks the code in `docs/components/*.md` against material, and against material-addons (a devDependency) for form and colorpicker: every JavaScript and TypeScript block type-checks and runs in Chromium, each documented event handler receives the fields it reads, and every `.mtrl-…` class a block names exists. `scripts/check-docs.ts` explains the fence annotations, and `scripts/check-docs/prelude.ts` declares what the examples take from the app. `CHECK_DOCS_PAGES` is how many Chromium pages that behaviour check opens at once: a whole number from 1 to 6, otherwise 2.

Client-side navigation progressively enhances the complete server pages. `src/client/site/client-navigation.ts` uses the Navigation API or click/popstate fallback to fetch HTML, wait for stylesheets, update page metadata, and swap content while preserving the header, primary navigation and section drawer. Reloads, direct links and JavaScript-off visits use the same server HTML. Links with `data-full-load`, external destinations, downloads and different layout shells use browser navigation.

Page entries register an initializer with `page-lifecycle.ts`. Each visit gets its content root and a lifecycle that owns event listeners, observers, subscriptions, timers and app teardown; persistent appearance and theme state stay outside that visit. Add a new page entry to `pageScripts` in the router when needed. `scripts/check-navigation.ts` exercises both routing paths and writes a 1440px drawer-navigation video and captures; `check-navigation-components.ts` retains the component-specific navigation playground checks.

## Structure

- `server.ts`: routes and restricted static asset serving.
- `src/server/shells/`: Eta page templates.
- `src/server/content.ts`: existing Markdown docs, navigation, heading links, and table of contents.
- `src/shared/components.ts`: component definitions, controls, and typed configuration builders shared by previews and generated code.
- `src/client/`: site controls, playground controls, and isolated Material preview.
- `styles/`: vlist.io styles copied unchanged, plus `site.css` and preview-only styles.
- `docs/components/`: supplied documentation; current library source and types guide playground configuration.

The site includes a compact landing page, a component catalog, all six Actions playgrounds (Button, Icon button, Button group, Split button, FAB, and Extended FAB), all ten Selection & input playgrounds (Checkbox, Switch, Radio buttons, Chips, Slider, Text field, Select, Search, Date picker, and Time picker), all six Navigation playgrounds (Navigation rail, Navigation drawer, Tabs, Menu, and App bar), all seven Containment playgrounds (Card, List, Carousel, Divider, Dialog, Bottom sheet, and Side sheet), all five Communication playgrounds (Badge, Progress, Loading indicator, Snackbar, and Tooltip), and all supplied component documentation. Each playground shares a configuration panel, independent Material theme controls, and preview/code tabs with contextual copying. View code uses a locally bundled highlight.js JavaScript grammar and the vlist.io syntax colors, following the site’s light/dark mode. No benchmark infrastructure is included. The docs include additional/legacy references such as form and colorpicker; their examples are checked by `bun run docs:check`.

The styles and fonts are copied locally rather than served from a sibling project, so the site can be deployed with its own files. Runtime does not depend on vlist.io. Build installs `material` from npm as pinned in `package.json` and `bun.lock`.

## Component pages

Each component has four tabs: Overview, Playground, Develop and Accessibility. The owner set the Overview's shape on 2026-11-26: it is built from sections by property, not by scenario, and follows m3.material.io's figures.

- **At a glance** opens most Overviews: a few points in our own words, never m3.material.io's text, beside the live component in a realistic scene, often in a device frame. The scenes are in `NOTES` in `src/server/component-properties.ts`.
- **A section per property** (Variant, Size, Shape, State and so on) shows the property's values side by side in one stage, numbered, with a legend of names only. The sections are in `PROPERTIES` in the same file, one list per component.
- **Known issues** ends the Overview: what M3 recommends that material does not do yet, and the known bugs, one sentence each. The entries come from material's specs matrix, sent by material's team with the version and date checked; an entry goes when its fix ships. They are in `KNOWN_ISSUES`.

How the stages are built:

- **In the page, no iframe.** A stage is server-rendered material elements inside `div.catalog-visual.catalog-visual--<slug>`. Iframes slow the page down; the Playground keeps its own.
- **The stage style:** dots every 8px over `surface-container-low`, the first row inset by 8px, a 12px radius, and the height of its content.
- **The client module** `src/client/catalog/<slug>.ts` defines the elements and any figure behaviour; its `define(visual)` may return a cleanup.
- **Overlays shown in place.** Material keeps one menu, one snackbar and one search view open per page, and opens dialogs, modal sheets and pickers in the browser's top layer. So their figures show the real component made visible in the page without opening it, as a catalog surface (`surface()` in `src/client/catalog/surface.ts`). Opening them would move focus, scroll the page or cover it with a scrim. Their buttons still work; a menu's or a search's button opens the real one.
- **Claims:** any statement about what m3.material.io says comes from a page read that day and cites it in the code; facts about the library come from its docs and its code.

When you add or change a section, check it in a browser at 1440px and at phone width, check that nothing takes focus or scrolls the page on load, then run `bun run test:browser`.

## Search (SEO)

The owner set these choices on 2026-11-25. Search Console then showed md3.io at an average position of about 14, with a 3.7% click-through rate, on searches such as "md3", "md3 web" and "material design 3 web".

**Titles.** `documentTitle()` in `src/server/seo.ts` builds every page's `<title>`, `og:title` and `twitter:title`. Each title stays under 65 characters, the most a search result shows. A route passes only the page's own name (for example "Button: Develop"), and that name stays the breadcrumb's.

| Page | Title |
|---|---|
| Home | md3.io – Material 3 Expressive components for the web |
| Components overview | Material 3 Expressive components for the web \| md3.io |
| Component, Overview tab | Button – Material 3 Expressive web component \| md3.io |
| Component, Develop tab | Button API and examples – Material Design 3 \| md3.io |
| Component, Accessibility tab | Button accessibility – Material Design 3 \| md3.io |
| Guide | Theming – Material Design 3 for the web \| md3.io |
| Other pages | Credits \| md3.io |

**"Material 3 Expressive" is the lead term** where a reader lands: the home page, the components overview and a component's Overview tab. Expressive is M3's latest evolution, and few web libraries implement it yet, which sets md3.io apart. Google names it "Material 3 Expressive" / "M3 Expressive" on m3.material.io and its *Building with M3 Expressive* post (read on 2026-11-25). Every component's Overview title says it, including components Expressive did not change, such as Divider, because the library implements M3 Expressive as a whole. The Develop and Accessibility tabs keep "Material Design 3", for people who search the classic name. Descriptions carry both terms.

**Descriptions** say what the page holds and for which frameworks (React, Vue, Svelte, Solid, vanilla JS, Web Components). The searchable part comes first, so Google's cut at about 160 characters falls on the tagline.

**Crawling.** `robots.txt` blocks nothing (`robotsTxt()` in `src/server/seo.ts`). The internal routes, `/preview/` (the playground frames) and `/api/`, answer `X-Robots-Tag: noindex` instead. When `robots.txt` blocked them, Google indexed the preview frames from the component pages' links without fetching them, and never read their `noindex`. Search Console reported this as "Indexed, though blocked by robots.txt". Don't block them again: Google can only drop a page it is allowed to fetch.

**Structured data.** Every page carries a `BreadcrumbList` (Home › section › page). The home page also carries `SoftwareApplication` and `WebSite` with the `/?q=` search action (`structuredData()` in `src/server/seo.ts`).

**For AI tools** (FLO-1564, `src/server/markdown-docs.ts`), the documentation is also served as Markdown, which AI tools, AI search and crawlers read more reliably than HTML:
- `/llms.txt` maps the library: a paragraph, then every guide and component page as Markdown, grouped.
- `/llms-full.txt` holds every guide and component document in one file.
- Every guide has a twin: `/core/architecture/` has `/core/architecture.md`. A component's Develop and Accessibility tabs have theirs at `/components/<slug>/develop.md` and `…/accessibility.md`, and each HTML page points to its twin with `<link rel="alternate" type="text/markdown">`.
- The Markdown is the docs' own: facts filled in, links made absolute to the twins, and each `example` block expanded into the code the page shows, one fenced block per framework.

**Addresses.**
- The sitemap (`/sitemap.xml`) lists every public page, with its source file's last commit date.
- `data/published-urls.txt` lists every address ever published. `test/published-urls.test.ts` requires each to answer 200 or 301, and requires the sitemap's pages to be listed there.
- A component's documentation is its Develop tab, and `/docs/components/<slug>/` answers 301 there, keeping the query string. The guides left `/docs/` too, for `/get-started/`, `/core/` and `/styles/`, and Develop's for Get started and Core (2026-12-22); every old address answers one 301 (`movedDoc` and `movedGuide`, `src/server/content.ts`).
- A renamed address redirects in one hop, never through a second redirect.

## Deploy

The preview serves the site's `next` branch with material built from the current revision of material's `next`. The updater polls that revision once per pass and verifies each change before recording it. Without a material source clone, it uses the npm preview path. See [CONTRIBUTING.md](CONTRIBUTING.md) for the branch model.

- `ecosystem.next.config.cjs` defines `md3.io-next` (`bun server.ts`, loopback only on port 4301, with `MD3_PREVIEW=next` identifying the preview site and controlling noindex and robots/sitemap responses). Updates are driven by the signed GitHub webhook listener and hourly safety check in `ecosystem.webhook.config.cjs`, both run only through `pm2-admin.service`.
- The preview uses a separate clone of `next`. Each update stages the site and installs a SHA-512-verified tarball from the recorded material revision. The cache reuses that tarball for site-only updates. The current preview keeps serving until the candidate passes its build and identity check. A failed material build is retried when material next changes or the same revision is manually dispatched again. The site clone follows `origin/next`; avoid editing it by hand.
- With a dedicated `material-addons` clone, the updater also polls add-ons `main`, then builds and installs the verified add-ons tarball against the candidate's material installation. Without a clone it starts with the npm pin. The add-ons cache is keyed by both source revisions, and the preview identity marker lists the running add-ons source version. Failed add-ons builds have their own record, so the updater can keep serving the last working add-ons while it updates the site and material.
- For a source gate, run `bash scripts/material-source-gates.sh <material-sha> <material-clone> [<addons-sha> <addons-clone>]` after a frozen install in a disposable gate checkout. The command installs material first, then optional add-ons, and restores the repository's registry pins before the gates. Set `MD3_MATERIAL_GATE_CLONE` to the material clone for the theme parity test to read the generator at the installed source commit.
- nginx uses `next.md3.io.conf` and a separate TLS certificate, renewed with the others.
- The repository owner runs `ops/next-preview-root.sh` for setup and `ops/next-preview-root-undo.sh` for undo, each once as root using a single command that verifies the script's SHA-256 at the reviewed merge commit before executing it.
- The preview updater manages the standalone clone, and `deploy.sh` leaves it alone. Only a release switch asked for by name turns the live path into a release symlink; the updater then defers to release switching. [Pre-built releases](#pre-built-releases) says how to return.

md3.io runs on **floor-vps** behind Cloudflare: nginx (`deploy/nginx/md3.io.conf`) proxies to the `md3.io` PM2 process (`ecosystem.production.config.cjs`, port 4300). After the approved main commit is pushed, the operator runs `bash scripts/deploy.sh`. `DEPLOY_HOST` defaults to `admin@46.226.104.226`; `DEPLOY_DIR` defaults to `/home/floor`, containing the `md3.io` checkout. `DRY_RUN=1 bash scripts/deploy.sh` prints the exact remote script without opening SSH. The access log appends `rt=` (request time) and `urt=` (upstream time) to the combined fields; a change to `deploy/nginx/md3.io.conf` is applied on the server with `nginx -t` and then a reload.

Before any fetch or reset, deploy requires an active `pm2-admin.service`, a live nonzero `MainPID` matching `/home/admin/.pm2/pm2.pid`, its RPC socket, executable Bun/PM2 files, and a known running `md3.io` process. Every PM2 call repeats the daemon guard. The script uses the unit's `/home/admin/.bun/bin/bun --bun` runtime, `/home/admin/.local/share/fnm/node-versions/v18.17.1/installation/lib/node_modules/pm2/bin/pm2`, and `PM2_HOME=/home/admin/.pm2`; update these paths together with any unit/runtime migration. A host override must provide the same service/runtime layout.

After preflight, deploy records the previous commit, resets the checkout to `origin/main`, moves aside any legacy symlinked `node_modules/material`, installs from `bun.lock`, builds, and rechecks that `md3.io` is still running immediately before reloading it once. A process that stopped during the build is refused. It then checks that the same systemd-owned daemon remains and the site answers HTTP 200. There is no missing-process start fallback. **Do not run PM2 by hand to recover a stopped unit**: a hand-started daemon prevents the systemd unit from starting correctly.

A failure after reset can leave the running process reading changed files, even when no reload occurred. The script reports the previous commit and an exact `git -C … reset --hard …` command to restore the checkout; it does not roll back automatically. The operator must inspect `pm2-admin`, restore the intended commit, reinstall and rebuild, and arrange any recovery reload through the verified systemd-owned daemon.

### Pre-built releases

- `bash scripts/deploy.sh prebuild <full-sha>` installs and builds an isolated checkout. For a release candidate, set `MATERIAL_TARBALL` to an absolute path on the deployment host. The tarball must match the registry lock's SHA-512. Only the disposable installer sees a local file locator.
- `bash scripts/deploy.sh switch <full-sha>` requires a pre-built release at the current tip of `main`. On the first switch the existing checkout and the new symlink exchange names atomically on Linux. Subsequent switches atomically replace the symlink. The PM2 app keeps its existing directory and command.
- Switch verifies that the reloaded app runs in the release directory and serves both `/` and `/components/button/`. On failure it restores the prior pointer and attempts to reload it. On success it records `PREVIOUS` and keeps three release directories, including the active and previous releases. Older releases move to recoverable `.trash` inside the release directory.
- `bash scripts/deploy.sh rollback [reason] [--until-material x.y.z]` activates `PREVIOUS`, including the original checkout after the first switch. Before switching stable it writes `/home/floor/.md3io-stable-deploy.hold`, recording UTC time, the release being left, and the optional reason. It uses the same reload and health checks; a failed activation leaves the hold in place. Preview rollback does not write a stable hold.
- While held, automatic stable deploys emit `held: <first line>; main <sha> not deployed` and exit successfully without building or switching. Explicit stable activation commands (`switch` and a no-argument deploy) are refused: run `bash scripts/deploy.sh release-hold` to resume them. `prebuild <sha>` remains available so the publication workflow can prepare the candidate that ends a version hold; it changes neither the live path nor the hold. Holds are independent of release folders and survive rollback to older scripts. Use the reviewed deploy tooling for manual operations, even when the live release predates holds.
- `--until-material 3.23.12` adds a conditional second line, `until material 3.23.12`. A hold containing only that line is also supported. The installed guard permits a candidate only when its SHA pins an exact stable material version at least that new (numeric major/minor/patch comparison). It keeps the hold through prebuild and activation, then removes it only after the candidate is confirmed live and the hold still matches the exact bytes judged before deployment. Failed builds or activations preserve the hold for another attempt; edits made during deployment are preserved too. Ranges and prereleases do not qualify. Unreadable, malformed or unknown holds stay held; symlinked holds and locks are refused. `release-hold` is stable-only. Next deploys retain their existing behavior.
- **next.md3.io needs no deploy command.** The merge into `next` starts its updater; the page's `md3-preview` meta names the commit it serves. With `DEPLOY_SITE=next`, every mode of `deploy.sh` is refused while the preview is a plain checkout: it would build the merge a second time, with material from npm, and once such a release is live the updater stops following material's and material-addons' `next`.
- `DEPLOY_NEXT_RELEASE=1 DEPLOY_SITE=next bash scripts/deploy.sh …` hands the preview over to releases on purpose. It then has its own release directory and follows only this repository's `next`, at each deploy command. Use `DRY_RUN=1` to see the remote script.
- **To return the preview to its updater**, run this on the server, as the account that deploys. The release that is live becomes the plain checkout again, in one short pause, and keeps serving. The updater then builds and checks the current `next`, and only then puts it live. If the release cannot be moved, the link is put back and nothing changes.

  <!-- preview:return -->
  ```sh
  (
    set -euo pipefail
    cd /home/floor
    exec 9<>.md3io-next-preview.lock
    flock -x 9
    [[ -L md3.io-next ]] || { echo 'The preview is a plain checkout already.'; exit 0; }
    release=$(readlink md3.io-next)
    [[ -d "$release/.git" && -d "$release/dist" && -d "$release/node_modules" ]] || { echo "Not a whole release: $release" >&2; exit 1; }
    unlink md3.io-next
    mv -T -- "$release" md3.io-next || { ln -s -- "$release" md3.io-next; exit 1; }
  ) && PREVIEW_LOCK_WAIT=1 bash /home/floor/md3.io-next/scripts/preview-next.sh
  ```

### Signed GitHub webhooks

Both md3.io (`main`, on stable `material@latest`) and next.md3.io (`next`, on `material@next`) deploy automatically on signed GitHub `push` webhooks — no polling loop and no GitHub Actions:

- **Listener (`scripts/webhook-listener.ts`, `src/server/webhook-listener.ts`):** Runs under `pm2-admin.service` via the explicitly installed `/home/floor/md3io-webhook/current/ecosystem.webhook.config.cjs` (`md3.io-webhook`), bound strictly to `127.0.0.1:4390` on path `/hooks/github`. Both processes retain `/home/floor/md3.io` as their configured cwd, but their entry scripts, listener core and stable hold guard are installed outside release folders. Restarting during rollback therefore retains the guarded routes. Every script resolves its own files by absolute path or relative to its source, independent of cwd. Changes are installed explicitly and applied through the ecosystem configuration, never from inside `switch`. `POST https://hooks.floor.io/hooks/github` reaches it through a tunnel plus a forward to that host's `127.0.0.1:4390` (no nginx change or root step on `md3.io`). If Cloudflare returns `403` on GitHub's initial `ping` delivery, add a Cloudflare WAF skip rule for `hooks.floor.io/hooks/github`.
- **Security:** Reads the shared webhook secret from `WEBHOOK_SECRET_FILE` (default `/home/floor/.config/md3io/webhook-secret`, `0600`) or `WEBHOOK_SECRET` — never from the repository. Verifies `X-Hub-Signature-256` (HMAC-SHA256 of the raw request bytes with `timingSafeEqual`) before parsing JSON, requires `application/json`, enforces a 1 MiB body limit, logs delivery metadata only (never the secret or body), and executes static argv arrays with a validated 40-hex commit SHA (`^[0-9a-f]{40}$`).
- **Routing and queuing:** `floor/md3.io` (`main`) first runs `/home/floor/md3io-webhook/current/scripts/deploy-stable-guard.sh <sha>`, then the live release's `scripts/deploy-stable.sh <sha>` (`DEPLOY_LOCAL=1 bash scripts/deploy.sh prebuild <sha>` then `switch <sha>`, keeping `PREVIOUS` for rollback); `floor/md3.io` (`next`) and `floor/material` (`next`) run `scripts/preview-next.sh`. Runs are serialized both in the listener's per-site queue (coalescing multiple pushes during an active run into one follow-up with the latest SHA) and across processes via per-site `flock` lock files (`.md3io-stable-deploy.lock` and `.md3io-next-preview.lock`) shared with the hourly safety check.
- **Hourly safety check (`md3.io-hourly-check` in `ecosystem.webhook.config.cjs`):** Runs the installed `/home/floor/md3io-webhook/current/scripts/webhook-hourly-check.sh` once an hour to catch any missed webhook for either site; both scripts are no-ops when the live site is already current.
- **Rollback:** Run the reviewed `bash scripts/deploy.sh rollback "reason" --until-material 3.23.12` (or set `DEPLOY_LOCAL=1` when already in the deploy environment) to switch stable back to `PREVIOUS` with health checks and hold it there. Omit `--until-material` for an indefinite hold. Run `bash scripts/deploy.sh release-hold` to end the hold explicitly.
- **Adding another site (e.g. vlist.io, teamcli.io):** Append a `WebhookRoute` entry (`{ repo, branch, site, command, passSha }`) to `DEFAULT_WEBHOOK_ROUTES` in `src/server/webhook-listener.ts`, add the site's idempotent check to `scripts/webhook-hourly-check.sh`, and point that repository's GitHub webhook at `https://hooks.floor.io/hooks/github` with the shared secret.
- **Owner setup:** (1) create the shared webhook secret in the floor password manager, and (2) add the webhook on `floor/md3.io` and `floor/material` with payload URL `https://hooks.floor.io/hooks/github`, content type `application/json`, and just the `push` event.

### Installing and updating automatic deploy tooling

The repository configuration installs the listener and hourly loop with `pm2 start ecosystem.webhook.config.cjs && pm2 save` under the existing systemd-owned PM2 daemon. Deploy and rollback do not reload these processes. The previous loop and listener followed the live release for scripts, so rolling back also restored deployment code. The replacement installs a small guard, its hold helper, the hourly runner, listener entry/core and ecosystem configuration outside releases; it does not copy the site's deploy/build scripts.

Install the outside files from the approved checkout **before merging this change**: the first deployment makes the existing hourly loop call the outside guard. Then merge; after deployment finishes, apply the installed configuration to move both process entry paths outside releases. A plain process reload can retain the old script path. Installation and every later update use the one command below; installation deploys no site. Python3 is required for conservative hold parsing, numeric version comparison and atomic installation; it is already used by the existing first-switch path exchange.

```sh
DEPLOY_DIR=/home/floor bash <approved-checkout>/scripts/install-webhook.sh
```

After the merge and deployment, and after verifying `pm2-admin.service` is active, its nonzero MainPID equals `/home/admin/.pm2/pm2.pid`, that PID is alive, and `/home/admin/.pm2/rpc.sock` exists, apply the configuration through that daemon:

```sh
export PM2_HOME=/home/admin/.pm2
/home/admin/.bun/bin/bun --bun /home/admin/.local/share/fnm/node-versions/v18.17.1/installation/lib/node_modules/pm2/bin/pm2 startOrReload /home/floor/md3io-webhook/current/ecosystem.webhook.config.cjs --only md3.io-webhook,md3.io-hourly-check --update-env
/home/admin/.bun/bin/bun --bun /home/admin/.local/share/fnm/node-versions/v18.17.1/installation/lib/node_modules/pm2/bin/pm2 save
/home/admin/.bun/bin/bun --bun /home/admin/.local/share/fnm/node-versions/v18.17.1/installation/lib/node_modules/pm2/bin/pm2 describe md3.io-webhook
/home/admin/.bun/bin/bun --bun /home/admin/.local/share/fnm/node-versions/v18.17.1/installation/lib/node_modules/pm2/bin/pm2 describe md3.io-hourly-check
```

Verify the listener's arguments name `/home/floor/md3io-webhook/current/scripts/webhook-listener.ts` and the hourly loop names `/home/floor/md3io-webhook/current/scripts/webhook-hourly-check.sh`; both configured cwd values remain `/home/floor/md3.io`. Verify both are online and the loopback listener answers a request before considering migration complete. The installation atomically changes a `current` symlink and retains prior installation directories. It never reloads PM2 itself. After every successful stable deployment, including a current-release no-op, the installed guard compares its files against the live release. A difference prints `webhook install out of date, run <command>` and exits nonzero after deployment completes, without undoing it. Repeat the installation and configuration steps to update it. During a hold only the held line is printed and stale-copy reporting is suppressed.

The Material published workflow runs from `main` for a publication dispatch or a manual dispatch. It verifies the current npm tag and the exact PR lock, requires the four gates and a cross-lab approval at that head, then permits a pinned merge whose tree matches the gated tree. Stable releases target `main` and previews target `next`. Activation reuses a pre-built candidate when its tree matches the merge commit. Cache purge is optional and uses the configured zone ID for the site that just switched.

The Date picker playground requires mtrl PR #182 or newer. It uses the selective Date picker stylesheet and the native calendar/input modes, with configurable date limits and modal confirmation by default. The preview and copied example use the component API directly.

Fixed Tabs also apply a horizontal flex direction in both the preview and copied example to compensate for the current stylesheet's column direction. Navigation previews include application-owned triggers and actions with matching cleanup in their code examples. App bar scroll/visibility states are controlled directly from the configuration panel.

Card and Carousel use bundled SVG artwork in `assets/playground/`. Copied examples identify these demo image paths so they can be replaced with application assets. Dialog and sheet examples include their open buttons; Divider includes a sized container so both orientations and insets can be demonstrated.

Communication previews cover the current library variants, including flat/wavy progress and determinate/indeterminate loading indicators. Badge and Tooltip examples include their target icon buttons, and Snackbar includes its show button and cleanup. Tooltip’s rich variant currently changes its surface styling; the library accepts plain text content.

The List playground requires the full list anatomy API from mtrl PR #181 or newer. It uses typed text/media/control slots, structural dividers/subheaders, and native list actions. Selection stays synchronized with View code; the Save controls act independently of row selection.
