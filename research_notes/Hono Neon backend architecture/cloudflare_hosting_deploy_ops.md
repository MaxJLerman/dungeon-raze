# Cloudflare hosting, deploy and ops for DungeonRaze (game page + Hono API Worker + Neon via Hyperdrive)

Researched 2026-11-29. Every page date below is the page's `dateModified` metadata unless noted. Almost all sources are Cloudflare docs edited in Oct to Nov 2026. Nothing relied on is older than 2025, except the April 2024 blog post noted under abuse protection. Web searches used: 5 of the 12 allowed.

## 1. Serving the game page: Workers Static Assets vs Pages, limits, one origin for page and `/api/*`

### Takeaway
Use one Worker with Static Assets. Pages is not formally deprecated, but Cloudflare's own Pages docs now say "for new static sites and full-stack applications, start with Cloudflare Workers", and all new feature work goes to Workers. Requests for static assets are free and unlimited. `assets.run_worker_first: ["/api/*"]` sends only API paths to the Hono code, so the page and the API share one origin. One trap on Free: once the 100k/day request limit is hit, `/api/*` returns 429 while the page itself keeps serving.

### Cited Findings
- The Pages docs landing page (2026-11-28) says: "For new static sites and full-stack applications, start with Cloudflare Workers." It still shows Pages as "Available on all plans" — [Cloudflare Pages docs](https://developers.cloudflare.com/pages/)
- A Cloudflare blog post of 2025-04-08 says "you should start with Workers" and "Cloudflare Pages will continue to be supported". It also says "all of our investment, optimizations, and feature work will be dedicated to improving Workers" — [Cloudflare blog: Full-stack development on Workers](https://blog.cloudflare.com/full-stack-development-on-cloudflare-workers/)
- The migration guide (2026-11-12) does not call Pages deprecated. Its compatibility matrix lists features only Workers has: Gradual Deployments, Workers Logs, Logpush, Tail Workers, Source Maps, Cron Triggers, Rate Limiting, assets on a path and non-root routes. Workers lacks one thing Pages has: custom domains whose nameservers are not on Cloudflare — [Migrate from Pages](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/), [Compatibility matrix](https://developers.cloudflare.com/workers/static-assets/compatibility-matrix/)
- A third-party search summary claimed that "Cloudflare deprecated Pages in April 2025". No Cloudflare page supports that claim. The product that is deprecated is Workers Sites, not Pages — [Workers Sites docs](https://developers.cloudflare.com/workers/configuration/sites/)
- Billing (2026-11-12): "Requests to static assets are free and unlimited. Requests to the Worker script ... are billed according to Workers pricing." Storing assets costs nothing extra — [Static Assets billing and limitations](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)
- The same page adds a note for the Free tier: requests that match `run_worker_first` patterns always invoke the Worker. "If you exceed your free tier request limits, these requests will receive a 429 (Too Many Requests) response instead of falling back to static asset serving." Negative patterns (`!/...`) keep serving assets — [Static Assets billing and limitations](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)
- Static asset limits on Free (Paid in brackets), from the limits page dated 2026-11-25:
  - 20,000 files per Worker version (100,000)
  - 25 MiB per file (25 MiB)
  - 100 `_headers` rules
  - 2,000 static and 100 dynamic `_redirects`
  - Wrangler 4.34.0 or later is needed for the raised file-count limits

  [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- Other Free-plan Worker limits (Paid in brackets), from the same page:
  - 100,000 requests/day, resetting at midnight UTC (no limit)
  - 10 ms CPU per HTTP request (up to 5 min)
  - 128 MB memory
  - 50 external subrequests, plus 1,000 to Cloudflare services (10,000)
  - 64 env vars of 5 KB each
  - Worker size 64 MiB uncompressed, with no compressed-size limit
  - 1 s startup time
  - 100 Workers per account
  - Versions kept 30 days

  The page adds that the average Worker uses about 2.2 ms CPU per request, and "Heavier workloads that handle authentication ... typically use 10-20 ms." — [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- How `run_worker_first` works (2026-11-12):
  - Values: a boolean (default `false`) or an array of up to 100 patterns.
  - "The array supports glob patterns with `*` for deep matching."
  - A pattern with a leading `!` is negative, and "Negative patterns have precedence over non-negative patterns". The order of entries does not matter.
  - The docs' example is `["/api/*", "!/api/docs/*"]`.
  - `.assetsignore`, in .gitignore format, keeps files out of the upload.

  [Static Assets binding](https://developers.cloudflare.com/workers/static-assets/binding/)
- By default an asset match is served first. Only a request that matches no asset reaches the Worker's `fetch()`. `env.ASSETS.fetch(request)` serves assets from inside the Worker. The documented config shape is `"assets": { "directory": "./dist/", "binding": "ASSETS", "not_found_handling": "single-page-application", "run_worker_first": [...] }` — [Worker script routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/)
- Version skew: after a deploy, an HTML request and an asset request can be served by different versions. Rollbacks and gradual deploys have the same issue — [Static Assets billing and limitations](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [Rollbacks](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/)

### Inferences
- For DungeonRaze the API Worker could ship `dist/index.html` as its assets directory, with `run_worker_first: ["/api/*"]`. The page then costs nothing per load and never counts toward the 100k/day Worker requests. Only API calls do. Use `not_found_handling` only if the game wants SPA fallback; it is a single file today.
- Asset-first matching means a file named like an API path in `dist/` would win. Keeping `/api/*` in `run_worker_first` removes that risk.
- The game page has one file, so the 20,000-file and 25 MiB limits are far away.
- Better Auth plus Drizzle on Postgres may come close to the 10 ms CPU cap on Free. Password hashing is the main risk. This is a risk to flag to the Better Auth researcher, not a finding.

### Gaps
- The billing page says a `run_worker_first` request over the limit gets a 429. The limits page says Free over-limit requests get Error 1027, with fail-open or fail-closed set per route. The two pages do not reconcile, which is probably because assets-plus-Worker projects behave differently. Treat the 429 as the documented behaviour for `/api/*` and test it.
- I found no Cloudflare statement giving a date for retiring Pages.

## 2. Domains: workers.dev vs a custom domain, Registrar price, Custom Domains vs Routes, service bindings to the relay

### Takeaway
A workers.dev subdomain works for cookies, Turnstile and a same-origin page plus API. It cannot use zone features: WAF rate-limiting rules, Bot Fight Mode, turning off Browser Integrity Check, or configuration rules. Cloudflare also recommends a route or custom domain for production. A .com through Cloudflare Registrar costs about $10.46 to $11.17 a year, at the registry price with no markup. I found no official dollar figure (see Gaps). One Worker can call the relay through a service binding at no extra request cost. That keeps the relay as a separate Worker with its own deploys, which is reasonable.

### Cited Findings
- workers.dev page (2026-11-06):
  - Each Worker gets `<worker>.<subdomain>.workers.dev`.
  - "It's recommended to run production Workers on a Workers route or custom domain". workers.dev "is treated as a Free website and is intended for personal or hobby projects that aren't business-critical."
  - `"workers_dev": false` turns it off. Adding `routes` makes Wrangler infer `false` on the next deploy.

  [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)
- Browser Integrity Check runs on every workers.dev request, including Preview and Version URLs. "You cannot turn off this check for a workers.dev hostname". Rules in your own zone do not affect it. Clients that send some default library User-Agents get error 1010 before the Worker runs. Those requests never appear in Worker logs — [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)
- `workers.dev` and `pages.dev` are on the Public Suffix List (list version 2026-11-29_08-21-45_UTC, in Cloudflare's section). So `x.workers.dev` counts as its own registrable site. Browsers will not accept a cookie set with `Domain=workers.dev`, and cookies are not shared with other people's workers.dev Workers — [Public Suffix List](https://publicsuffix.org/list/public_suffix_list.dat)
- Turnstile widgets accept "standalone hostnames" as FQDNs, and adding a hostname also covers its subdomains. Zones on your Cloudflare account are offered as a convenience, not required. The limit is 10 hostnames per widget on Free — [Turnstile hostname management](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/) (2026-04-27), [Turnstile plans](https://developers.cloudflare.com/turnstile/plans/) (2026-08-14)
- Google OAuth branding: "All domains used in your project, whether in the branding page or client configuration pages must be pre-registered" as authorized domains. Apps going through verification should verify their domains in Search Console. "Verified domains can use any top private domain". No page date is shown — [Google Cloud Help: OAuth branding / authorized domains](https://support.google.com/cloud/answer/15549049)
- Custom Domains vs Routes (2026-11-12):
  - Both need an active Cloudflare zone that you own.
  - A Custom Domain sends every path on a hostname to the Worker. It creates the DNS record and an Advanced Certificate automatically.
  - Matching is by exact hostname, with no wildcard DNS. The hostname must not already have a CNAME. Apex and `www` need separate handling.
  - Routes match URL patterns such as `example.com/*` and use a placeholder DNS record you manage.

  [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
- Worker-to-Worker calls in the same zone:
  - A global `fetch()` to a Worker on a route fails without a service binding. A `fetch()` to a Worker on a Custom Domain succeeds.
  - WAF custom and managed rules are not evaluated on these same-zone subrequests.

  [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- Service bindings (2026-11-12):
  - Config: `"services": [{ "binding": "RELAY", "service": "dungeon-raze-relay" }]`.
  - Calls go by RPC (`WorkerEntrypoint` methods, recommended) or HTTP (`env.RELAY.fetch(req)`).
  - The target can be left with no public URL at all.
  - "Service bindings don't increase costs", and calls through one "do not incur additional request fees".
  - With Wrangler environments, bind `<worker>-<env>`.

  [Service bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- A service binding called from a Preview reaches the bound Worker's production deployment — [Previews](https://developers.cloudflare.com/workers/previews/)
- Registrar (FAQ 2026-08-03; product page undated):
  - Sells at cost, "No markup", charging only what registries and ICANN charge.
  - "All domains on Cloudflare Registrar use Cloudflare nameservers". Using other nameservers means transferring the domain out.
  - Domains auto-renew by default. WHOIS is redacted by default.
  - Fees are non-refundable. A contact change can trigger a 60-day transfer lock.

  [Registrar docs](https://developers.cloudflare.com/registrar/) (2026-04-24), [Registrar FAQ](https://developers.cloudflare.com/registrar/faq/), [Registrar product page](https://www.cloudflare.com/products/registrar/)
- The .com price: Cloudflare's .com page says only "Cloudflare passes the registry's exact price to you", with no dollar figure — [Buy .com domains](https://www.cloudflare.com/application-services/products/registrar/buy-com-domains). Third-party trackers give these figures (not primary):
  - $10.46/yr, checked 2026-10-20 — [whtop](https://www.whtop.com/plans/cloudflare.com/135912)
  - $11.17 — [domainoffer.net](https://domainoffer.net/tld/com/cloudflare)
  - One search summary reported that Verisign's .com wholesale price would rise from $10.26 to $10.97 on 2026-11-01. I did not verify this with Verisign or ICANN.

### Inferences
- A workers.dev host is enough for a same-origin page plus API, Better Auth cookies (host-only, `Secure`, `SameSite=Lax`), and Turnstile.
- A custom domain is needed for any WAF or Bot Fight Mode protection, and for disabling Browser Integrity Check. It is also needed for a stable brand URL that does not change if the account's subdomain is renamed.
- Google OAuth will probably need a domain the owner can verify in Search Console once the app leaves testing mode. Buying a domain (about $11/yr) is the only cost in this plan. It is also the cleanest fix for the GitHub Pages loss.
- Keep the relay as its own Worker. It has its own Durable Object, deploy cadence and origin check, and a service binding makes calls from the API free and private. The page would still call the relay over WebSocket at its own URL. Alternatively, put both Workers on subdomains of the new domain, such as `play.example.com` and `relay.example.com`.

### Gaps
- No official Cloudflare dollar price for .com. Check the dashboard checkout before buying.
- I did not confirm that a workers.dev subdomain can be verified in Google Search Console. The PSL entry makes it a top private domain, but I have no Google statement on it.
- Steam: I did not research what Steam's Web API key or OpenID requires for a domain. The question was out of the search budget.

## 3. Deploying without GitHub Actions: wrangler from the laptop, Workers Builds, previews, gradual deploys, rollback

### Takeaway
`wrangler deploy` from the developer's machine needs no Git host at all. Workers Builds supports GitHub (through the "Cloudflare Workers & Pages" GitHub App), GitLab, Cursor Origin and Cloudflare Artifacts. Artifacts is the Cloudflare-hosted Git option, but it needs Workers Paid. On Free, Builds gives 3,000 build minutes a month and 1 concurrent build. GitLab is the Git-hosted option that avoids the restricted GitHub account. Rollback covers the last 100 versions, within 30-day version retention. Workers Previews give per-branch URLs.

### Cited Findings
- Wrangler reads `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from the shell environment, so a laptop or any scheduler can deploy without CI (page 2026-11-12) — [Wrangler system environment variables](https://developers.cloudflare.com/workers/wrangler/system-environment-variables/)
- For providers Builds does not support, Cloudflare points to external CI and `wrangler deploy` — [Git integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/) (2026-10-01)
- Supported providers are Artifacts, GitHub, GitLab and Cursor Origin, not self-hosted GitHub or GitLab — [Git integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/)
- GitHub (2026-11-10):
  - Uses the "Cloudflare Workers & Pages" GitHub App. Installing and authorizing are separate steps.
  - Status appears as PR comments and check runs. The page does not mention GitHub Actions.
  - Removing GitHub access disables new builds, but existing deployments keep running.
  - The page says nothing about restricted or suspended accounts.

  [GitHub integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/)
- GitLab (2026-11-08): works with gitlab.com through an authorized OAuth application, named "Cloudflare Pages" in GitLab. It posts merge-request comments with Preview URLs and commit statuses — [GitLab integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/gitlab-integration/)
- Cloudflare Artifacts is "Git-compatible storage within Cloudflare" that Builds can deploy from, with only `main` as the production branch. But "Artifacts requires a Workers Paid plan. Usage is not available on Workers Free." — [Artifacts integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/artifacts-integration/) (2026-10-01), [Artifacts](https://developers.cloudflare.com/artifacts/)
- Build limits, Free vs Paid (2026-10-28):
  - Build minutes: 3,000/month vs 6,000/month (Paid adds $0.005/min after that).
  - Concurrent builds: 1 vs 6.
  - Same on both: 20 min timeout, 8 GB memory, 20 GB disk.
  - CPU: 2 vCPU vs 4 vCPU.
  - The page does not say what happens on Free after 3,000 minutes.
  - Builds and their logs are kept 90 days.

  [Builds limits and pricing](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/), [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)
- Previews (2026-11-28; needs Wrangler 4.135.0 or later):
  - `npx wrangler preview` creates or updates a per-branch Preview under the same Worker. Each one gets a Preview URL for its latest deploy and an immutable Deployment URL.
  - workers.dev Preview URLs send `X-Robots-Tag: noindex`. Previews are public by default; Cloudflare Access can protect them.
  - Previews do not inherit production settings. They take a `previews` block, and their secrets are set by command.
  - Routes and Cron Triggers target production.
  - Free allows 100 Previews per Worker and 100 deployments per Preview. The oldest is deleted automatically.

  [Previews](https://developers.cloudflare.com/workers/previews/)
- Gradual deployments (2026-11-12):
  - `wrangler versions upload` creates a version without deploying it. `wrangler versions deploy` splits traffic by percentage.
  - Only the last 100 uploaded versions are eligible.
  - Only one version of a Durable Object runs at a time.

  [Gradual deployments](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/gradual-deployments/)
- Rollbacks (2026-11-19):
  - Run `wrangler rollback`, or use the dashboard under Deployments > Rollback. Either moves 100% of traffic to the chosen version.
  - Only the 100 most recent versions qualify. Versions older than 30 days may be deleted.
  - Bound resources (KV, D1, and so on) are not rolled back.
  - A rollback is blocked across Durable Object class lifecycle changes, or if a bound resource no longer exists.

  [Rollbacks](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/)

### Inferences
- The simplest plan that does not depend on GitHub is an `npm run deploy` script on the Mac: `node build.mjs --release` copies `dist/` into the Worker's assets, then `wrangler deploy` runs.
- A scoped API token in the shell lets the same script run from launchd or GitLab CI later.
- If push-to-deploy is wanted, mirror the repo to GitLab and connect Workers Builds there. Database migrations should stay a deliberate manual step either way: rollback does not undo schema changes, and code from an older version can break on new data.

### Gaps
- No Cloudflare or GitHub document says whether a GitHub account with Actions and Pages restricted can still install or use the Workers & Pages GitHub App. Builds do not use Actions, so it may work, but this is unverified. Test it, or use GitLab or local deploys.
- The 2024 blog post said gradual deployments started on the Free plan. The current page has no plan table, so I have no current statement on which plans have them.

## 4. Configuration: wrangler.jsonc, secrets, environments, Hyperdrive binding, `wrangler types`

### Takeaway
Use `wrangler.jsonc`. Cloudflare recommends it for new projects, and some newer features are JSON-only. Set secrets with `wrangler secret put`, and put local values in `.dev.vars` or `.env`, both git-ignored. Bindings, vars and secrets are not inherited by environments, so each environment must list its own. The Hyperdrive binding is `{binding, id}` with `localConnectionString` for local runs. `wrangler types` generates `worker-configuration.d.ts`.

### Cited Findings
- "Cloudflare recommends using `wrangler.jsonc` for new projects, and some newer Wrangler features will only be available to projects using a JSON config file." JSON config has been supported since Wrangler v3.91.0 (2026-11-12) — [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/)
- Hyperdrive binding: `"hyperdrive": [{ "binding": "HYPERDRIVE", "id": "<ID>" }]`. The config docs show `nodejs_compat_v2`, while the Neon example uses `nodejs_compat`. Create the configuration with `npx wrangler hyperdrive create <name> --connection-string="postgres://..."` — [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/), [Hyperdrive + Neon](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-database-providers/neon/) (2026-04-21)
- For Hyperdrive, Neon's example creates a dedicated role (`hyperdrive-user`) and uses the connection string with connection pooling unchecked, that is, the direct one — [Hyperdrive + Neon](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-database-providers/neon/)
- Local development (2026-04-21):
  - `wrangler dev` connects straight to a database through `localConnectionString`. Hyperdrive's pooling and caching do not apply there.
  - The recommended way to supply it is the env var `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_<BINDING>`. It takes precedence over the config value.
  - `wrangler dev --remote` uses the real Hyperdrive.

  [Hyperdrive local development](https://developers.cloudflare.com/hyperdrive/configuration/local-development/)
- Hyperdrive limits on Free (Paid in brackets), from the limits page dated 2026-11-27:
  - 10 configs (100)
  - About 20 origin connections per config (up to 1,500)
  - 60 s max query duration
  - 10 min idle timeout
  - 50 MB max cached response

  [Hyperdrive limits](https://developers.cloudflare.com/hyperdrive/platform/limits/)
- Secrets (2026-11-21):
  - `wrangler secret put <KEY>` "creates a new version of the Worker and deploys it immediately". With gradual deploys, use `wrangler versions secret put` instead. `--secrets-file` uploads secrets along with a deploy.
  - Local secrets go in `.dev.vars` or `.env`, not both. If `.dev.vars` exists, `.env` is ignored.
  - Per-environment files are `.dev.vars.<env>` or `.env.<env>`. "Add `.dev.vars*` and `.env*` to your project's `.gitignore`".
  - A `secrets.required` list makes `wrangler deploy` fail if a secret is missing.
  - Secrets Store holds account-level secrets and is in beta.

  [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
- Environments (2026-10-18):
  - Each environment deploys as a separate Worker named `<name>-<env>`.
  - "Bindings and environment variables are non-inheritable, and must be specified per environment".
  - Secrets are per environment: `wrangler secret put <KEY> --env <env>`.
  - Do not use `vars` for sensitive values.

  [Wrangler environments](https://developers.cloudflare.com/workers/wrangler/environments/)
- Previews are a newer option than environments. They live under the same Worker, so a staging environment is not strictly needed. Cloudflare has a "Compare workflows" page on the choice — [Previews](https://developers.cloudflare.com/workers/previews/)
- TypeScript (2026-11-18):
  - "We recommend you generate types for your Worker by running `wrangler types`". It writes `worker-configuration.d.ts`, holding the `Env` type for your bindings plus runtime types matched to your compatibility date and flags.
  - Do not edit that file. Re-run it after any config change.
  - It is recommended over `@cloudflare/workers-types`. Version 5 of that package dropped its dated entrypoints.

  [Workers TypeScript](https://developers.cloudflare.com/workers/languages/typescript/)

### Inferences
- A staging setup on Free:
  - A second Neon branch (Free allows 10 per project), behind a second Hyperdrive config (10 allowed).
  - Either an `env.staging` block, which makes the Worker `api-staging`, or a Preview with its own `previews` bindings.
  - Previews avoid a second Worker, but their Cron Triggers and service bindings still hit production. That matters if staging should not call the production relay.
- About 20 origin connections per Hyperdrive config on Free is ample for under 1,000 players.

### Gaps
- The docs disagree on the compatibility flag for Hyperdrive: `nodejs_compat_v2` in the config reference, `nodejs_compat` in the Neon guide. Check against the driver chosen; the data-path researcher may cover this.

## 5. Abuse protection on the Free plan: Rate Limiting binding, WAF rate limiting rules, Turnstile, Bot Fight Mode

### Takeaway
I found no official statement that the Workers Rate Limiting binding is or is not on Free. The docs describe it as approximate, per location and eventually consistent, with periods of only 10 or 60 seconds. A WAF rate-limiting rule on Free is 1 rule, counting by IP, with a 10 s period and a 10 s timeout. It applies only on a zone you own, so not on workers.dev. Turnstile is free with unlimited challenges, 20 widgets, three modes and mandatory server-side siteverify. The best fit for a "create guest" endpoint is a Turnstile token checked by siteverify, then a per-IP throttle. For "submit score", require a session, then throttle by user ID with a hard per-user cap in Postgres or a Durable Object.

### Cited Findings
- Rate Limiting binding (2026-11-12):
  - Config: `"ratelimits": [{ "name": "...", "namespace_id": "1001", "simple": { "limit": 100, "period": 60 } }]`. The period "Must be either 10 or 60". Needs Wrangler 4.36.0 or later.
  - Limits apply "separately in each Cloudflare location". Each check uses a locally cached count, so requests can pass the limit while counts sync, and a burst can exceed it.
  - For one strict global limit, the docs recommend a Durable Object limiter.
  - Recommended keys are user IDs, API keys and routes. The docs say to avoid keying on IP, because many users can share one.
  - Rate limiting bindings are not visible in the dashboard.
  - The page says nothing about plans or pricing.

  [Rate Limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
- GA on 2025-09-19: "stable and recommended for all production workloads". The changelog says nothing about plans — [Changelog: Rate Limiting GA](https://developers.cloudflare.com/changelog/post/2025-09-19-ratelimit-workers-ga/)
- 2026-11-04: `limit()` now accepts an optional `delta` for weighted calls (Wrangler 4.157.0 or later locally) — [Changelog: weighted requests](https://developers.cloudflare.com/changelog/post/2026-11-04-rate-limit-weighted-requests/)
- The launch blog of 2024-04-04 (older than 2025) said the binding was in open beta, with per-location limits. It said nothing about plans — [Cloudflare blog: production safety](https://blog.cloudflare.com/workers-production-safety)
- The only plan-related evidence is weak and secondary:
  - The compatibility matrix lists Rate Limiting as a Workers feature, with no plan qualifier — [Compatibility matrix](https://developers.cloudflare.com/workers/static-assets/compatibility-matrix/)
  - A third-party test of 2026-05-22 says "There is no additional charge for Rate Limiting Binding itself". It does not say which plan was used. It saw "only a few `success: false` out of 100 requests" against a limit of 10 per 60 s, so the binding was very permissive — [Classmethod: rate limit experiments](https://dev.classmethod.jp/en/articles/cloudflare-rate-limit-experiments/)
- WAF rate limiting rules on Free (2026-08-25):
  - 1 rule, counting by IP only.
  - Expression fields: Path and Verified Bot. No custom counting expression.
  - Counting period 10 s, mitigation timeout 10 s.
  - Throttling is Enterprise-only.

  [WAF rate limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/)
- WAF rules attach to your own zone. Rules in your own zone do not affect the workers.dev zone, as shown for Browser Integrity Check — [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)
- Turnstile Free (2026-08-14):
  - Up to 20 widgets and 10 hostnames per widget.
  - Unlimited challenges, all widget types, pre-clearance.
  - 7-day analytics. No Ephemeral IDs.

  [Turnstile plans](https://developers.cloudflare.com/turnstile/plans/)
- Turnstile modes (2026-04-16):
  - Managed (recommended): checkbox only when needed.
  - Non-Interactive: a spinner, no interaction.
  - Invisible: requires referencing Cloudflare's Turnstile Privacy Addendum in your privacy policy.
  - Hosted on `challenges.cloudflare.com`, which must be allowed by any CSP.

  [Turnstile widgets](https://developers.cloudflare.com/turnstile/concepts/widget/)
- Siteverify (2026-11-16):
  - `POST https://challenges.cloudflare.com/turnstile/v0/siteverify` with `secret` and `response`, optional `remoteip` and `idempotency_key`.
  - Tokens are valid 300 s, meant for one use, and at most 2048 characters.
  - The response carries `success`, `hostname`, `action`, `cdata`, `challenge_ts` and `error-codes`. Replays get `timeout-or-duplicate`.
  - Redemption is "eventually consistent", so concurrent replays can both succeed.
  - The client widget alone does not protect anything; validation must be server-side. Check `hostname` and `action`.

  [Turnstile server-side validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)
- Bot Fight Mode (2026-08-03):
  - Free. It challenges known-bot patterns with CPU-heavy challenges across the whole domain.
  - It "cannot be customized" and cannot be bypassed by WAF Skip rules.
  - It "may challenge API or mobile app traffic", and it auto-enables JavaScript Detections, which affects CSP.
  - It is a zone setting, so it needs a custom domain.

  [Bot Fight Mode](https://developers.cloudflare.com/bots/get-started/bot-fight-mode/)
- WAF best practices show per-path rules for `/login` that count only failed (401/403) responses. On Free that is not possible, because custom counting expressions are not available there — [WAF rate limiting best practices](https://developers.cloudflare.com/waf/rate-limiting-rules/best-practices/) (2026-10-23), [WAF rate limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/)

### Inferences
- **Create guest account:**
  - Require a Turnstile token from a Managed or Invisible widget bound to the game's hostname. Verify it with siteverify before inserting a row, and check `action === "guest"` and `hostname`.
  - Then apply a coarse per-IP check. That can be the binding if it deploys on Free, the relay-style in-memory limiter, or, with a custom domain, the single Free WAF rule on `/api/guest` at N per 10 s per IP.
  - Add a daily cap on guest creations in Postgres as the hard backstop.
- **Submit score:**
  - Require a session cookie, so anonymous abuse is already gated.
  - Throttle per user ID. User IDs are what the binding docs recommend as keys.
  - Enforce a hard rule in the database: one score per run ID, or per user per N seconds.
  - Validate plausibility on the server. This is a game-design question beyond hosting.
- The binding is fail-open and approximate. Treat it as a cost guard, not a security control, and keep a strict limit in Postgres or a Durable Object.
- Bot Fight Mode can break `fetch` calls from the game to `/api/*` on the same domain, because the challenges are for browsers navigating pages. It cannot be excepted on Free. Prefer Turnstile.

### Gaps
- **Is the Rate Limiting binding on Workers Free?** No Cloudflare page says yes or no: not the binding page, the pricing page, the GA changelog or the limits page. The compatibility matrix and a third-party "no additional charge" note suggest it is not gated, but that is not confirmation. The cheapest primary evidence would be to deploy a test Worker with a `ratelimits` binding on the Free account and see whether `limit()` returns results. The relay author's caution is still justified on documentation alone.
- I found no Turnstile siteverify rate limit documented.

## 6. Scheduled work: Cron Triggers on Free

### Takeaway
Free allows 5 Cron Triggers per account, in UTC, with 10 ms CPU each (wall time up to 15 min). Each run counts as a request. 10 ms CPU is enough for a nightly job that sends a few SQL statements, such as deleting expired guests and their sessions. The database does the work, and waiting on I/O is not CPU time.

### Cited Findings
- Free: 5 Cron Triggers per account (1,000 Paid). CPU per Cron Trigger is 10 ms on Free. A cron invocation's wall-clock duration limit is 15 min — [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- Syntax is `"triggers": { "crons": ["0 3 * * *"] }`, which can be set per environment. "Cron Triggers execute on UTC time."
- The handler is `async scheduled(controller, env, ctx)`. Test locally with `/cdn-cgi/local/scheduled?cron=...`.
- Changes can take up to 15 minutes to propagate, and runs may be missed in that time (2026-11-18).

  [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
- Pricing example 3 counts an hourly cron as "720 requests/month", so cron runs are billed and counted as requests — [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- CPU time is separate from duration: "There is no hard limit on duration" for HTTP; cron gets 15 min wall time — [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- Over the CPU limit, the run ends with error 1102 / `exceededCpu`. "Each isolate has some built-in flexibility" for rare overruns — [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- Each Hyperdrive query counts against the Free 100,000/day — [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)

### Inferences
- A nightly `DELETE FROM guest WHERE last_seen < now() - interval '30 days'` would fit in 10 ms CPU and a handful of Hyperdrive queries, including any cascade through Better Auth's session and account tables. Other jobs that fit:
  - Pruning expired sessions or verification rows.
  - Rolling up leaderboard snapshots in SQL.
  - Pinging Neon to measure usage.
- Doing the work in SQL (`DELETE ... RETURNING count`) rather than looping rows in JS keeps CPU low. Neon's compute will wake from scale-to-zero for the run.
- The relay uses no crons (assumption from the brief). The account has 5, so one or two for the API is fine.

### Gaps
- No Free-plan statement on whether a cron run that exceeds 10 ms is retried.

## 7. Observability: Workers Logs, tail, analytics, privacy defaults

### Takeaway
Workers Logs on Free gives 200,000 events a day with 3-day retention, until 2026-12-01. From 2026-12-01 it moves to Cloudflare Observability pricing: Free gets 0.5 GB a day of ingestion with 7-day retention, and ingestion simply stops at the cap, with no charge. New Workers have observability on by default, so a privacy-minded API should set it explicitly. Sample with `head_sampling_rate`, or turn off invocation logs and log only chosen events. `wrangler tail` gives live logs without storing them.

### Cited Findings
- "All newly created Workers will come with the observability setting enabled by default."
- Enable with `"observability": { "enabled": true, "head_sampling_rate": 0..1 }` (default 1). `observability.logs.invocation_logs: false` turns off the automatic per-request logs.
- Each invocation log contains "details about the request, response and related metadata".
- The maximum log size is 256 KB.
- Free: 200,000 log events/day, 3 days retention.
- "Beginning December 1, 2026, Workers Logs will use Cloudflare Observability pricing" (page 2026-11-18).

  [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/)
- Cloudflare Observability pricing, effective 2026-12-01 (page 2026-11-11):
  - Free includes 0.5 GB/day of ingestion and 7 days of retention. Extra ingestion is "Not available" on Free.
  - "On Free, Cloudflare stops ingesting new data when you reach the daily limit. Ingestion resumes when the allowance resets at 00:00 UTC."
  - Logs, Workers Traces and R2 data access logs share the allowance.
  - Size is measured uncompressed, including the attributes Cloudflare adds.

  [Observability pricing](https://developers.cloudflare.com/observability/pricing/)
- Real-time logs via `npx wrangler tail` or the dashboard:
  - Capture invocation logs, `console.*` output and exceptions.
  - May sample under high traffic.
  - Allow 10 viewers at most.
  - Include Durable Object logs.

  [Real-time logs](https://developers.cloudflare.com/workers/observability/logs/real-time-logs/) (2026-06-25)
- Monitors can alert on log-query thresholds — [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/)
- The Rate Limiting binding does not show in the dashboard. The docs suggest Logs or Traces, or Analytics Engine events, to observe 429s — [Rate Limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)

### Inferences
- For under 1,000 players, either Free allowance is plenty. Request volume also runs into the 100k/day Worker request limit before either log cap.
- A privacy-minded default for the API:
  - `observability.enabled: true`, `logs.invocation_logs: false`.
  - Explicit `console.log` lines for errors and abuse events, with no emails, tokens or full IPs. Hash IPs if logged at all.
  - Or keep it disabled like the relay and use `wrangler tail` when debugging.
- Logs are kept in the Cloudflare account, and stored invocation logs contain request metadata, so the game's privacy policy should mention them.

### Gaps
- The docs do not list exactly which request fields invocation logs store, such as whether all headers or client IP are included. Check one stored log in the dashboard before deciding.
- No statement on what happens before 2026-12-01 when 200,000 events/day is exceeded on Free.

## 8. Backups for Neon Free

### Takeaway
Neon Free gives 6 hours of instant restore (point-in-time, limited to 1 GB of change history), 1 manual snapshot and no scheduled backups. An offsite copy therefore means `pg_dump -Fc` over the direct, non-pooled connection, run on a schedule outside Neon. A Worker cannot run `pg_dump`. Options that avoid GitHub:
- launchd on the developer's Mac.
- A GitLab scheduled pipeline (400 free compute minutes a month).

Storage options:
- R2's free tier (10 GB-month, 1M Class A and 10M Class B operations a month, no egress fees). R2 needs an R2 subscription added through checkout, and it bills beyond the free tier whatever the Workers plan.
- The developer's disk or any cloud drive.

### Cited Findings
- Neon plans page (updated 2026-11-24), Free plan:
  - Restore and backup:
    - Instant restore: "up to 6 hours, limited to 1 GB of change history per project".
    - 1 manual snapshot. "Scheduled backups aren't available on Free."
  - Capacity:
    - 100 projects, 10 branches per project.
    - 100 CU-hours per project per month, autoscaling up to 2 CU.
    - Scale to zero after 5 min, which cannot be disabled.
    - 1 GB storage per project, 20 GB total.
    - 5 GB public network transfer per project per month.

  [Neon plans](https://neon.com/docs/introduction/plans)
- Neon backups overview (2026-11-04): history window of 6 h on Free, 7 d on Launch and 30 d on Scale. Neon has a guide for nightly pg_dump to S3 that uses a GitHub Action — [Neon backups](https://neon.com/docs/manage/backups)
- pg_dump guide (2026-11-04):
  - `pg_dump -Fc -v -d "<neon_database_connection_string>" -f <dump_file_name>`.
  - Use a direct, unpooled connection string. In the Console's Connect dialog, turn Connection pooling off.
  - Use the latest pg_dump and pg_restore, matching the project's Postgres version.
  - For accidental deletes, instant restore is faster.

  [Neon pg_dump](https://neon.com/docs/manage/backup-pg-dump)
- When the storage cap is hit, writes fail, but "Reads and `pg_dump` still work if compute is running" — [Neon plans](https://neon.com/docs/introduction/plans)
- R2 free tier (2026-10-30):
  - Free each month: 10 GB-month storage, 1 million Class A and 10 million Class B operations, egress free. Applies only to Standard storage.
  - After that: $0.015/GB-month, $4.50 per million Class A and $0.36 per million Class B operations.
  - Usage rounds up to the next unit.
  - The allowance "applies regardless of your Workers plan".

  [R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- "You need a Cloudflare account with an R2 subscription ... Complete the checkout flow to add an R2 subscription". "R2 is free to get started with included free monthly usage. You are billed for your usage on a monthly basis." (2026-11-12) — [R2 get started](https://developers.cloudflare.com/r2/get-started/)
- GitLab.com: "Free tier namespaces receive 400 compute minutes per month" (no page date shown) — [GitLab compute minutes](https://docs.gitlab.com/ci/pipelines/compute_minutes/)
- Free Workers get 10 ms CPU per invocation and 128 MB of memory — [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)

### Inferences
- A Worker cannot produce a real `pg_dump` because it cannot run binaries. It could `SELECT` table by table and write JSON or CSV to R2 from a cron. On Free, though, 10 ms CPU and 128 MB make that fragile beyond a small database. It is also a logical export, not a restorable dump with schema, sequences and roles.
- The robust free path is a `launchd` job on the Mac. Each night it runs `pg_dump -Fc` with a read-only role over the direct string. It then copies the file to a local folder plus R2, via `wrangler r2 object put` or any S3 client.
- GitLab CI scheduled pipelines are the server-side alternative that does not need GitHub. A dump of a database under 1 GB takes well under a minute, so 400 minutes a month covers daily runs.
- Use the one Free manual snapshot before risky migrations, and instant restore for mistakes noticed within 6 hours.
- Each dump reads the whole database over the public network, counting toward Neon's 5 GB/month transfer. A 100 MB database dumped daily uses about 3 GB a month, so watch dump size against that cap.

### Gaps
- Whether adding the R2 subscription needs a payment method on file. The docs say "checkout flow" but do not say a card is required.
- Whether a Neon Free account needs a card (not stated on the plans page).

## 9. Cost safety: what happens at each free limit, and can Free ever bill?

### Takeaway
On the Free plans, Workers, KV, Hyperdrive, Workers Logs and Neon fail or stop at their limits rather than charge. Workers return 1027, or 429 for `run_worker_first` paths. KV and Hyperdrive return errors. Logs stop ingesting. Neon suspends compute or blocks writes. R2 is the exception: it bills monthly beyond its free tier on any Workers plan, so a runaway backup job could cost money. Static assets stay up when the Worker limit is hit.

### Cited Findings
- Workers Free over 100k requests/day:
  - Error 1027. With fail-open the Worker is bypassed; with fail-closed a 1027 page is shown.
  - Over CPU: error 1102.

  [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- Assets-plus-Worker on Free: `run_worker_first` paths get 429 over the limit. Assets still serve — [Static Assets billing and limitations](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)
- KV Free:
  - 100,000 reads/day, 1,000 writes/day, 1,000 deletes/day, 1,000 lists/day, 1 GB storage.
  - "If you exceed any one of these limits, further operations of that type will fail with an error". Resets at 00:00 UTC.

  [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) (2026-11-18)
- Hyperdrive Free: 100,000 database queries/day. Every statement counts, SELECT and DDL alike. Over the limit, further operations "will fail with an error" — [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- Durable Objects Free: 100,000 requests/day, 13,000 GB-s/day, SQLite backend only — [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- Neon Free over its limits:
  - Out of CU-hours or network transfer: compute is suspended until the next billing period, with SQLSTATE 53000.
  - Over storage: writes fail.
  - "None of these limits delete your data."

  [Neon plans](https://neon.com/docs/introduction/plans)
- Logs Free (from 2026-12-01): ingestion stops at 0.5 GB/day; extra ingestion is not available — [Observability pricing](https://developers.cloudflare.com/observability/pricing/)
- The pricing page gives charge examples only for Workers Paid, which has a $5 monthly minimum. For Free it describes limits — [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- Workers spending limits:
  - For Paid accounts, a spending limit "can reject new invocations once its threshold is reached" with error 1103.
  - It covers only Workers requests and CPU, not KV, R2 or DO.
  - Static assets stay available.

  [Spend management](https://developers.cloudflare.com/workers/platform/spend-management/) (2026-11-13), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- R2 bills usage beyond the free tier monthly, and the allowance "applies regardless of your Workers plan" — [R2 pricing](https://developers.cloudflare.com/r2/pricing/), [R2 get started](https://developers.cloudflare.com/r2/get-started/)
- Workers Builds over 3,000 minutes on Free: not stated. Paid is charged $0.005 per minute over 6,000 — [Builds limits and pricing](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/)
- Registrar fees are real charges and non-refundable — [Registrar FAQ](https://developers.cloudflare.com/registrar/faq/)

### Inferences
- With the API on Workers Free, Hyperdrive and Neon Free, the worst case of an abuse spike is an outage until 00:00 UTC (Workers and Hyperdrive) or until Neon's next billing period. There is no bill. The page itself keeps loading, but the game would need to handle a 429 from `/api/*` gracefully, for example by playing offline without saving.
- The only items in this plan that can charge money are the domain and R2 usage beyond the free tier.
- For a 1,000-player game, Hyperdrive's 100k queries/day is the tightest daily cap. 1,000 players at 100 statements a day each uses all of it. Better Auth's session lookups on every request count too. Cache the session in the cookie, or cut queries per request, to stay well under it.
- Neon's 100 CU-hours a month is about 4.2 CU-hours a day. At the minimum size with scale-to-zero after 5 idle minutes, sporadic traffic is fine. Steady traffic all day would exhaust the allowance. The data-path researcher should size this.

### Gaps
- No Cloudflare page states in so many words that "a Free plan account can never be billed". The evidence is that every Free-plan limit is described as an error or a stop. R2, Registrar and any paid add-on can bill.
- Behaviour after 3,000 Workers Builds minutes on Free is not documented.
