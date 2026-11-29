# Accounts, score persistence and time-windowed leaderboards: browser now, Steam/Godot later

Researched 2026-11-29. Prices in USD. Pricing pages were read on that date unless a source date is given. Where only a search-result summary was available (no full page read), the finding says so.

## 1. Browser login with low friction and low cost (guest accounts, magic links, passkeys, OAuth, Steam OpenID), provider and email costs, and privacy/legal basics

### Takeaway
A guest account created silently on first play, upgraded later to email magic link, Google, Discord or Steam, is supported out of the box by both Supabase Auth (free up to 50,000 MAU) and the free open-source Better Auth library (Lucia is deprecated). Email for magic links costs nothing at indie volume (Resend's free plan is 3,000 a month). The legal minimum is a working account deletion path (GDPR Art. 17, and Apple's rule if an iOS app ever ships) plus a neutral age screen if any data is collected, since COPPA reaches general-audience games once they have actual knowledge of a user under 13. The amended COPPA rule's compliance deadline was 2026-04-22.

### Cited Findings
**Guest / anonymous accounts**
- Supabase `signInAnonymously()` creates a real user with no email or PII; the user uses the `authenticated` Postgres role. An anonymous user cannot get back into the account after signing out, clearing browser data or switching devices. — [Supabase docs: Anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous)
- Supabase upgrade path: `updateUser()` with an email (verify first to add a password), or `linkIdentity()` with an OAuth provider such as Google. This requires "manual identity linking" to be enabled. — [Supabase docs](https://supabase.com/docs/guides/auth/auth-anonymous)
- Supabase: RLS policies should check the `is_anonymous` JWT claim (for example, a restrictive insert policy so guests cannot write to some tables). It "strongly recommends" invisible CAPTCHA or Cloudflare Turnstile for anonymous sign-ins. The default IP rate limit is "30 requests per hour". There is no automatic cleanup: the docs give SQL to delete anonymous users older than 30 days. — [Supabase docs](https://supabase.com/docs/guides/auth/auth-anonymous)
- Better Auth anonymous plugin: `signIn.anonymous()` makes a user with a generated email. When the guest later signs in by another method, an `onLinkAccount(anonymousUser, newUser)` callback lets you move data to the new account. After that the anonymous user is deleted by default; `disableDeleteAnonymousUser` keeps it. — [Better Auth docs: Anonymous plugin](https://www.better-auth.com/docs/plugins/anonymous)

**Auth library and provider status and cost**
- Lucia: the maintainer announced in October 2024 that Lucia v3 would be deprecated by March 2025 and the project would become a learning resource for building auth from scratch. The npm package is marked deprecated. — [wisp.blog](https://wisp.blog/blog/lucia-auth-is-dead-whats-next-for-auth); [GitHub lucia-auth/lucia](https://github.com/lucia-auth/lucia) (search summary only)
- Better Auth: "The Better Auth framework is free and open source". The paid product is "Infrastructure" (dashboard, audit logs, security features) on top of a self-hosted instance. — [Better Auth pricing](https://better-auth.com/pricing) (search summary only; no tier prices seen)
- A secondary source says Auth.js went into maintenance mode and its team joined Better Auth in September 2025. — [wisp.blog / search results](https://www.wisp.blog/blog/nextjs-auth-libraries-to-consider-in-2025) (secondary; not verified against a primary source)
- Clerk Hobby (free): 50,000 Monthly Retained Users per app, up to 3 social connections, email links (magic links) included, **passkeys not included on Hobby**. Pro is $25/mo ($20/mo billed annually). Overage beyond 50,000 MRU starts at $0.02 per MRU. Business is $300/mo. — [Clerk pricing](https://clerk.com/pricing)
- Supabase Free: 50,000 MAU, 500 MB database per project, 5 GB egress, 2 active projects; "Free projects are paused after 1 week of inactivity." Anonymous sign-ins and custom SMTP are included. Pro is from $25/mo with 100,000 MAU and 8 GB disk, then $0.00325 per MAU. — [Supabase pricing](https://supabase.com/pricing)
- WorkOS AuthKit: free up to 1 million MAU, then reported at $2,500 per extra million. Enterprise SSO costs $125 per connection per month. — [WorkOS pricing](https://workos.com/pricing) (search summary; mostly third-party sources such as [markaicode, Nov 2026](https://markaicode.com/pricing/workos-pricing/)). One outlier page lists a different table. — [guptadeepak.com](https://guptadeepak.com/ciam-compass/vendors/workos/) (treat as unreliable)
- Auth0 free plan: 25,000 MAU, according to WorkOS's own comparison blog (a competitor). Its last big change (September 2024) was to the free plan. — [WorkOS blog](https://workos.com/blog/auth0-vs-workos-pricing-comparison) (vendor-biased; not checked against Auth0's page)
- Sign in with Apple on the web requires a paid Apple Developer Program membership ($99/yr). An Apple DTS engineer confirms the requirement. — [Apple Developer Forums](https://developer.apple.com/forums/thread/766107); [Akamai guide](https://techdocs.akamai.com/identity-cloud/docs/the-sign-in-with-apple-social-login-configuration-guide)

**Steam login on the web (OpenID)**
- Steam is an OpenID 2.0 provider with the OP endpoint `https://steamcommunity.com/openid/`. The claimed ID has the form `http://steamcommunity.com/openid/id/<steamid>`, so a website can learn the user's 64-bit SteamID. Steam provides sign-in button images. After login, ownership can be checked with `CheckAppOwnership` or `GetPublisherAppOwnership` (the latter needs a Publisher Web API key). — [Steamworks: User Authentication and Ownership](https://partner.steamgames.com/doc/features/auth)

**Email sending costs (magic links)**
- Resend Free: 3,000 emails/month, 100/day, 3 custom domains. Pro is $20/mo for 50,000/month. — [Resend pricing](https://resend.com/pricing.md)
- Postmark: "All new accounts start off on our free developer plan with 100 emails per month," with no overages on Free. Basic is $15/mo for 10,000 emails; overage is $1.80 per 1,000 (10K to 125K tier). — [Postmark pricing](https://postmarkapp.com/pricing.txt)
- Amazon SES: about $0.10 per 1,000 emails à la carte plus $0.12/GB. Newer plans (Essentials at $0.16 per 1,000, Pro +$105/mo per region, Enterprise +$500) were reported in 2026. The old 3,000 messages/month for 12 months free tier is said by one 2026 article to have ended for new accounts on 2026-07-21. — [AWS SES pricing](https://aws.amazon.com/ses/pricing/); [usecarly, 2026](https://www.usecarly.com/blog/amazon-ses-pricing/); [dev.to, 2026](https://dev.to/mr_manushukla/amazon-ses-pricing-plans-in-2026-essentials-vs-pro-vs-enterprise-and-when-a-la-carte-still-wins-1ohg). **Conflict:** AWS's pricing page snapshot still described the 3,000 free tier; not resolved.

**Security practice (OWASP)**
- OWASP has a dedicated Passkey Security Cheat Sheet for relying parties. Its advice: bind registration to the intended account, require recent authentication before changing passkeys, rate limit and log enrolment, and protect registration endpoints against CSRF. — [OWASP Passkey Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Passkey_Security_Cheat_Sheet.html) (seen via search summary)
- OWASP Session Management: a session token is about as strong as the strongest login method. Use at least 64 bits of entropy from a CSPRNG, and cookies marked Secure, HttpOnly and SameSite (`__Host-` prefix). Rotate tokens on re-authentication. — [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) (the entropy figure came from a secondary summary)
- OWASP Developer Guide: emailed links should go only to pre-registered addresses and be temporary. — [OWASP Developer Guide](https://devguide.owasp.org/04-design/02-web-app-checklist/06-digital-identity) (no magic-link-specific OWASP page was found)

**Privacy and legal**
- COPPA applies to general-audience sites and services that have "actual knowledge" they collect personal information from children under 13. Such operators need not investigate ages. Asking age-revealing questions (for example, school grade) can create actual knowledge. — [FTC: COPPA not just for kids' sites](https://ftc.gov/business-guidance/resources/childrens-online-privacy-protection-rule-not-just-kids-sites); [FTC COPPA FAQ](https://ftc.gov/tips-advice/business-center/guidance/complying-coppa-frequently-asked-questions) (read via search summaries of archived 2015 to 2024 versions)
- The FTC wants a *neutral* age screen (the user enters month and year of birth). Pre-filled dates, or screens that encourage users to lie about their age, do not comply. — [FPF summary of FTC FAQ update](https://fpf.org/blog/ftc-updates-coppa-faqs/)
- Amended COPPA Rule: effective 2025-06-23; compliance required by **2026-04-22** (some provisions excepted). It adds a written data security program and a written, posted data retention policy. — [Federal Register 2025-05904](https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule); [Hunton, 2026-04-23](https://www.hunton.com/privacy-and-cybersecurity-law-blog/coppa-rule-amendment-compliance-deadline-approaches)
- GDPR Art. 17 gives a right to erasure, with limits. Apple's App Store rule 5.1.1(v), enforced from 2022-06-30, requires apps that let users create an account to let them start account deletion inside the app, for all users worldwide. — [Apple: Offering account deletion in your app](https://developer.apple.com/support/offering-account-deletion-in-your-app); [Goodwin, 2022](https://www.goodwinlaw.com/en/insights/blogs/2022/06/delete-my-account-and-all-my-personal-data-apples-app-requirement-takes-effect) (sources dated 2021 to 2023)

### Inferences
- The lowest-friction path for a game where scores already exist is a silent guest account on first visit (a token kept in localStorage), with a prompt to upgrade when the player first has something worth keeping, such as a first saved run or a leaderboard place. Both Supabase and Better Auth support exactly this, including moving the guest's rows to the upgraded account.
- Clerk's free tier lacks passkeys, and Apple sign-in costs $99/yr. For a solo developer, the cheap set is magic link plus Google, Discord and Steam OpenID, with passkeys added later through a free library.
- Supabase's free tier pauses a project after a week of inactivity, a real risk for a hobby game with bursty traffic. Free MAU caps (50,000) are far above likely early usage.
- Guest accounts store no PII. A neutral age screen, run only when an email is collected, plus a delete-account button, covers the COPPA and GDPR basics cheaply. This is not legal advice.

### Gaps
- Discord OAuth2 cost and terms were not checked (believed free, but unsourced here).
- Better Auth's passkey, magic link and Postgres adapter support was not confirmed on its docs (the anonymous plugin page did not cover them). Infrastructure tier prices were not seen.
- Auth0's own pricing page was not read. The current SES free tier for new accounts is unresolved.
- No current primary text of the FTC COPPA FAQ was read; points come from summaries.

## 2. Steam: leaderboards, Steam Cloud, auth tickets and the Web API, the app fee, rules on third-party accounts, and linking web and Steam identities

### Takeaway
Steam leaderboards are free and generous (10,000 per app, an int32 score plus 64 int32 of detail per entry) but have no time windows. A weekly board means creating a new leaderboard per period through `FindOrCreateLeaderboard` (in-game or by Web API). With "trusted writes", only your server can post scores through the Publisher-key Web API. For your own backend, the client gets a `GetAuthTicketForWebApi` ticket and the server checks it with `ISteamUserAuth/AuthenticateUserTicket`, which returns the SteamID. Valve's docs explicitly describe auto-creating and linking a third-party account to the SteamID so that Steam users never log in twice. The app fee is $100, returned after $1,000 adjusted gross revenue.

### Cited Findings
**Leaderboards (client SDK)**
- "Each Steamworks title can create up to 10,000 leaderboards". One entry per player per board. Each entry is an int32 score plus optional details of up to 64 int32 values, which Steam does not sort or parse. — [Steamworks: Leaderboards](https://partner.steamgames.com/doc/features/leaderboards)
- Sort methods: Ascending or Descending. Display types: Numeric, Seconds, Milliseconds (formatting only). Upload methods: KeepBest, or ForceUpdate ("Steam will always replace the user's score"). The upload result reports whether the score changed and the old and new global rank. — [Steamworks: Leaderboards](https://partner.steamgames.com/doc/features/leaderboards)
- `FindOrCreateLeaderboard` creates boards at run time; the sort and display arguments are ignored if the board exists. The doc does not mention daily, weekly or other time windows. — [Steamworks: Leaderboards](https://partner.steamgames.com/doc/features/leaderboards)
- Board setting "Writes: Trusted" means clients cannot set scores; only the SetLeaderboardScore Web API can. "Reads" can be limited to friends. — [Steamworks: Leaderboards](https://partner.steamgames.com/doc/features/leaderboards)
- `AttachLeaderboardUGC` attaches a Cloud file (replay, ghost) to an entry. "Once attached, the content will be available even if the underlying Cloud file is changed or deleted by the user." — [Steamworks: Leaderboards](https://partner.steamgames.com/doc/features/leaderboards)

**Leaderboards (Web API, server side)**
- ISteamLeaderboards Web API methods: DeleteLeaderboard, DeleteLeaderboardScore, FindOrCreateLeaderboard (v2), GetLeaderboardEntries, GetLeaderboardsForGame, ResetLeaderboard, SetLeaderboardScore. All need a "Steamworks Web API publisher authentication key" and "MUST be called from a secure server". — [Steamworks Web API: ISteamLeaderboards](https://partner.steamgames.com/doc/webapi/ISteamLeaderboards)
- SetLeaderboardScore takes `scoremethod` KeepBest or ForceUpdate and `details` of up to 256 bytes. FindOrCreateLeaderboard has `onlytrustedwrites` and `onlyfriendsreads` (both default false); its `sortmethod` defaults to Ascending. GetLeaderboardEntries supports RequestGlobal, RequestAroundUser and RequestFriends with a range. No rate limits or entry caps are documented. — [Steamworks Web API: ISteamLeaderboards](https://partner.steamgames.com/doc/webapi/ISteamLeaderboards)

**Auth tickets for your own server**
- `GetAuthTicketForWebApi`: the client waits for `GetTicketForWebApiResponse_t`, then sends the ticket to its server. The server calls `ISteamUserAuth/AuthenticateUserTicket` over HTTPS with the ticket hex-encoded and gets back the 64-bit SteamID. Session tickets "must only be used once". — [Steamworks: User Authentication and Ownership](https://partner.steamgames.com/doc/features/auth)
- The identity string passed to AuthenticateUserTicket must match the one given to GetAuthTicketForWebApi when the ticket was made. — [Steamworks Web API: ISteamUserAuth](https://partner.steamgames.com/doc/webapi/isteamuserauth) (search summary)
- Key requirement is stated inconsistently: one section says AuthenticateUserTicket "allows either a Steam Web API Key or a Web API Publisher Key that is associated with the AppID". The "Linking From In-game" section says it "requires a Web API Publisher Key". The hosts also differ (`partner.steam-api.com` vs `api.steampowered.com`). — [Steamworks: User Authentication and Ownership](https://partner.steamgames.com/doc/features/auth)
- Alternative: Encrypted App Tickets are decrypted on your server with a private key from Steamworks settings (no HTTPS call to Steam). They expire "21 days after they are issued" and are only created for users who own the app. The key "must not be distributed within your application in any way". — [Steamworks: User Authentication and Ownership](https://partner.steamgames.com/doc/features/auth)
- Ownership is checked automatically for session tickets (`k_EAuthSessionResponseNoLicenseOrExpired` if the user lacks a license). — [Steamworks: User Authentication and Ownership](https://partner.steamgames.com/doc/features/auth)

**Linking accounts, and third-party account rules**
- Valve's own guidance: associate a third-party account with the user's SteamID, then grant access by verifying the SteamID alone. This "eliminates the need for Steam users to do any sort of secondary login", and new accounts can be created and linked automatically. Linking can be done in-game (ticket plus Web API) or in a browser (OpenID). — [Steamworks: User Authentication and Ownership](https://partner.steamgames.com/doc/features/auth)
- No Steamworks rule forcing or forbidding a third-party account was found in the docs read. Store listings that "require a 3rd Party account" exist and draw player complaints (user opinion, not policy). — [Steam Community thread](https://steamcommunity.com/discussions/forum/0/4337600100417492572)
- Valve does require store-page disclosure of kernel-mode anti-cheat (a separate rule). — [Neowin](https://www.neowin.net/news/steam-now-requires-games-to-disclose-on-store-pages-if-they-use-kernel-mode-anti-cheat/)

**Steam Cloud**
- No default quotas: the developer sets "Byte quota per user" and "Number of files allowed per user", enforced per user per game. The maximum single FileWrite is 100 MB. Auto-Cloud (no code, syncs root paths at launch and exit) vs the ISteamRemoteStorage API (more control). Cross-platform is the default and "strongly recommend[ed]". No developer fee is mentioned. Users can turn Cloud off. — [Steamworks: Steam Cloud](https://partner.steamgames.com/doc/features/cloud)

**App fee**
- The Steam Direct fee is $100 per app, non-refundable but "recoupable in the payment made after your product has at least $1,000.00 Adjusted Gross Revenue". — [Steamworks: App fee](https://partner.steamgames.com/doc/gettingstarted/appfee)

**Cheating on Steam leaderboards (real cases)**
- Megabonk (a 2026 roguelike): the developer "nuked the leaderboards" as a stopgap, then patched to "prevent them from being broken again". — [PC Gamer](https://www.pcgamer.com/games/roguelike/after-cheaters-broke-steams-most-popular-roguelikes-leaderboards-its-dev-issued-a-fix-and-a-warning-cheaters-you-better-watch-your-ass-or-im-clapping-your-cheeks-back-to-the-shadow-realm-where-you-belong) (article body did not load; details from the search summary only)
- My Friend Pedro (2019): the developer reset the leaderboards, they were hacked again, and the developer said they "can't think of a good way of preventing it". — [Steam Community, My Friend Pedro](https://steamcommunity.com/app/557340/discussions/0/1640915206446843600) (search summary, 2019)
- Capcom confirmed widespread cheating on Monster Hunter Wilds' global leaderboard and removed scores and banned offenders. — [TweakTown](https://www.tweaktown.com/news/104692/capcom-responds-to-the-rampant-cheating-in-monster-hunter-wilds/images/applenews-v4.png) (search summary)

### Inferences
- Weekly and yearly boards on Steam must be emulated with one board per period, named for example `score_w2026-48` or `score_y2026`, created with FindOrCreateLeaderboard. 10,000 boards covers about 190 years of weekly boards for one mode, but it fills faster with per-class or per-gate boards.
- The cleanest Steam design keeps your own Postgres as the source of truth. The Steam build proves identity with a Web API ticket, your server validates the run, and your server optionally mirrors accepted scores to trusted-write Steam boards with SetLeaderboardScore. Steam's overlay and friends boards then come free, and clients cannot post junk. The Steam leaderboard's details payload (64 int32, or 256 bytes via Web API) is too small to be the run record.
- Because Valve itself recommends auto-creating a third-party account keyed by SteamID, a `user_identities(provider='steam', subject=steamid64)` row on the same user table as web logins is the standard pattern. A web player links Steam through OpenID; a Steam player is signed in silently.
- Steam Cloud is a file sync, not a database. It suits local settings and saves but cannot serve cross-device leaderboards or web players, so run records should live on your server.

### Gaps
- The Steamworks docs state no rate limits for leaderboard Web API calls or for AuthenticateUserTicket.
- No primary Valve text was found on whether a game may *require* a non-Steam account, or on any store disclosure field for it.
- The full PC Gamer article on Megabonk's fix could not be read.

## 3. Godot: GodotSteam status, HTTPRequest and web export calling a REST backend, CORS, and keeping the same backend

### Takeaway
GodotSteam is active, MIT-licensed and on Codeberg (version 4.24, Steamworks SDK 1.65). It has Godot 4 module and GDExtension builds and wraps `getAuthTicketForWebApi`. A Godot port, desktop or web, can call the same JSON REST backend with HTTPRequest. A web export is bound by the browser's same-origin policy, so the backend must send CORS headers for the game's origin, exactly as the current JS page already needs. Nothing in the backend needs to change for a Godot port.

### Cited Findings
- GodotSteam's official repository is on Codeberg, with branches `godot2`, `godot3`, `godot4` and `gdextension`. MultiplayerPeer and a server build are separate repos. The current version is 4.24, compatible with Steamworks SDK 1.65 (GodotSteam 4.21+). License: MIT. — [Codeberg godotsteam/godotsteam](https://codeberg.org/godotsteam/godotsteam)
- The Godot Asset Library lists "GodotSteam GDExtension 4.4+" (submitted March 2026, based on GodotSteam 4.18 and SDK 1.64). — [Godot Asset Library #2445](https://godotengine.org/asset-library/asset/2445) (search summary)
- GodotSteam's changelog: "Added: new User function getAuthTicketForWebApi". — [GitHub cridenour/GodotSteam](https://github.com/cridenour/GodotSteam) (older mirror; search summary)
- Godot releases: 4.6 in January 2026; 4.7 in June 2026 (with Steam Frame support). No confirmation was found of a GodotSteam build for 4.7. — [GamingOnLinux, 2026-06](https://gamingonlinux.com/2026/06/godot-engine-4-7-is-out-bringing-a-new-asset-store-hdr-support-steam-frame-support); [GamingOnLinux, 2026-01](https://www.gamingonlinux.com/2026/01/the-free-and-open-source-godot-engine-4-6-is-out-now-with-major-upgrades)
- HTTPRequest is "the easiest way to make HTTP requests in Godot". It handles one request at a time per node, sends JSON POSTs with `Content-Type: application/json`, and accepts custom headers as `"header: value"` strings. Don't ship database credentials or tokens in the game, since released builds can be decompiled. — [Godot docs: Making HTTP requests](https://docs.godotengine.org/en/stable/tutorials/networking/http_request_class.html)
- Web export: the HTTP classes are "Subject to same-origin policy". There is no threaded or blocking mode, no chunked responses, and host verification cannot be turned off. Low-level networking is "not implemented due to lacking support in browsers"; only HTTP, WebSocket client and WebRTC are available. — [Godot docs: Exporting for the Web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)
- Threaded web exports need `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` (or the PWA service-worker workaround). Single-threaded is the default and needs neither header. — [Godot docs: Exporting for the Web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)
- Cloudflare Hyperdrive gives Workers pooled connections and default-on query caching to existing Postgres (AWS, GCP, Azure, Supabase, Neon, PlanetScale; also CockroachDB and Timescale). It is "Available on Free and Paid plans". — [Cloudflare Hyperdrive docs](https://developers.cloudflare.com/hyperdrive/)

### Inferences
- If the API is plain HTTPS plus JSON with bearer tokens, rather than a vendor's JS SDK, the same endpoints serve the current JS page, a Godot desktop build (no CORS there) and a Godot web build (CORS needed). A vendor JS SDK such as supabase-js would have to be swapped for raw REST calls in Godot; Supabase's REST and Auth endpoints are plain HTTP, but that was not checked here.
- Under COEP `require-corp`, cross-origin requests and resources need CORS or CORP headers. A threaded Godot web build would make the backend's CORS setup stricter (inference from standard browser behaviour; not stated in the Godot page).
- Since DungeonRaze already runs a Cloudflare Worker for the co-op relay, a Worker API in front of Postgres through Hyperdrive puts the backend on infrastructure already in use.

### Gaps
- godotsteam.com returned HTTP 403, so the exact GDScript signatures for leaderboards and `getAuthTicketForWebApi` were not read.
- GodotSteam cannot run in a web export (Steamworks is a native SDK). That is an inference; no doc statement was found.
- The JavaScriptBridge docs (Godot web calling page JS, for example reusing an existing login token) were not read.

## 4. Leaderboard design in Postgres: schema, weekly, yearly and all-time windows, indexing, rank queries at scale, Redis vs Postgres, time zones

### Takeaway
At indie scale, plain Postgres is enough. Keep an append-only `runs` table as the record, plus a "best per player per board-period" table keyed by `(board, period, player)`, with a composite index `(board, period, score DESC, reached_at ASC)`. Upsert only on improvement, read the top N from the index, and get a player's rank as 1 + count of better scores. A measured example: 200,000 players, top 100 in 0.17 ms, a deep rank in 15 ms. Redis sorted sets are an optional cache only past hundreds of thousands of ranked players per period. Fix the reset to one stated time zone (UTC Monday 00:00 is the ISO week) and store the period key on the row rather than computing it at query time.

### Cited Findings
- Encore (2026-11-18) schema: `best_scores(season TEXT, player_id TEXT, score BIGINT, reached_at TIMESTAMPTZ DEFAULT now())`, PK `(season, player_id)`, index `(season, score DESC, reached_at ASC)` serving both top-N and "players ahead" counts. — [Encore: How to Build a Game Leaderboard Backend](https://encore.dev/articles/gaming-leaderboard-backend)
- Submit is an upsert `ON CONFLICT ... WHERE best_scores.score < EXCLUDED.score`, so a lower score changes nothing and `reached_at` moves only on improvement (ties go to whoever reached the score first). — [Encore](https://encore.dev/articles/gaming-leaderboard-backend)
- Measured on Postgres 17 with 200,000 players in one season: top 100 from the index in 0.17 ms; rank of a player near position 2,000 in 1.7 ms; rank of last place in 15 ms (the count reads every index entry ahead). The top 100 is cached for 5 s. — [Encore](https://encore.dev/articles/gaming-leaderboard-backend)
- Encore's guidance: Postgres is enough for "up to a few hundred thousand" ranked players per season. Add a Redis sorted set beside Postgres, not instead of it, when "where am I" on very large boards is the hottest query. Redis breaks ties by member name, so a first-to-reach rule must be encoded in the score. Postgres stays the record Redis is rebuilt from. — [Encore](https://encore.dev/articles/gaming-leaderboard-backend)
- Redis sorted sets: ZADD and ZREVRANK are O(log N), top-K is O(log N + K). Postgres's window-function rank "scans all rows unless optimized". The common hybrid is Redis for live boards and Postgres for canonical scores and history. Weekly Redis keys are like `leaderboard:weekly:{isoyear}:{isoweek}` with a 14-day TTL; one pipeline updates all-time, monthly, weekly and daily boards. No benchmarks are given. — [OneUptime, 2026-03-31](https://oneuptime.com/blog/post/2026-03-31-redis-redis-sorted-sets-vs-postgresql-for-leaderboards/view)
- `rank()` leaves gaps after ties; `dense_rank()` and `row_number()` do not. A window function cannot be filtered in the same SELECT's WHERE, so a subquery or CTE is needed. — [Neon docs: rank()](https://neon.tech/docs/functions/window-rank); [PostgreSQL docs: window functions](https://www.postgresql.org/docs/16/functions-window.html)
- One write-up reports a naive rank query over millions of rows taking 10 s. — [search summary of leaderboard write-ups](https://levelup.gitconnected.com/how-we-created-a-real-time-leaderboard-for-a-million-users-555aaa3ccf7b) (secondary; context not verified)
- `date_trunc(field, source [, time_zone])`: for timestamptz input, truncation happens in the given zone ("truncation to day produces a value that is midnight in that zone"); without the argument it uses the session TimeZone. ISO weeks "start on Mondays and the first week of a year contains January 4". Use `isoyear` with `week` for consistent results (2012-12-31 is ISO week 1 of 2013). `date_trunc` has no `isoyear` field. — [PostgreSQL docs: Date/Time Functions](https://www.postgresql.org/docs/current/functions-datetime.html) (the page shows itself as PostgreSQL 19 docs, saying 19 was released 2026-11-19; that date is unusual for a Postgres major release and is reported as the page states it)

### Inferences
- A suggested shape for DungeonRaze:
  - `runs` (id, user_id, gate, mode solo/coop, class, build `COOP_BUILD`, ruleset version, score, duration, seed, created_at, status accepted/flagged/rejected, details JSONB).
  - `board_best` (board_id, period_key, user_id, score, run_id, reached_at), with PK `(board_id, period_key, user_id)` and index `(board_id, period_key, score DESC, reached_at)`.
  - On each accepted run, upsert three rows: `w:2026-W48`, `y:2026` and `all`.
  - Reads are then index range scans. No partitioning or materialised views are needed until the table is very large.
- Precomputed period keys avoid the ISO-year and Gregorian-year mismatch: decide that "this year" means Gregorian year in UTC and "this week" means ISO week in UTC, and compute both once at insert. A materialised view would only be needed for rollups such as a per-class "top 100".
- Partitioning `runs` by month or year is an archive and retention tool. It is not needed for ranking at this scale.
- Co-op runs need a rule: either one board entry per player, or a separate co-op board keyed by the pair. Both players' accounts should be recorded on the run.

### Gaps
- No primary benchmark was found for index-only scans of the rank count at millions of rows, or of partitioned vs single-table boards.
- No source on how large games choose reset time zones; the UTC choice above is an inference.

## 5. Anti-cheat for client-computed scores: server validation, plausibility bounds, signed sessions, replays, rate limits, what indies do, Steam's handling

### Takeaway
Anything computed and submitted only by the client can be forged from the browser console. The practical, layered approach indies use is:
- a server-issued run session with server-side timing
- plausibility bounds tied to game design
- rate limits
- keeping full run records so bad entries can be reviewed and removed
- for the highest-value entries, uploading a seed plus input log and re-simulating it on the server

Re-simulation needs deterministic simulation and is the only strong check. Steam itself does not police leaderboard cheating: developers reset boards or use trusted writes.

### Cited Findings
- A browser game that checked scores only on the client was beaten by calling its `submitScore()` from the console. — [itch.io post](https://itch.io/post/15202845) (search summary)
- Some browser game portal SDK leaderboards "submit scores client-side with no backend, meaning values can be manipulated before submission". — [bugnet.io](https://bugnet.io/blog/how-to-fix-leaderboard-cheating-and-fake-scores) (search summary)
- Replay verification: the server "takes the original seed, re-runs the player's recorded inputs through a server-side copy of the game logic" to compute the score. — [dev.to: server-authoritative validation for a prize-based game](https://dev.to/gowtham_r_2002/dont-trust-the-score-building-server-authoritative-validation-for-a-prize-based-mobile-game-246i) (search summary)
- Replaying a client-authored event log "without checking game rules just moves the trust problem into a larger payload". Bounds are "useful defense-in-depth". Re-simulate only top-ranked runs, since those are "the most-targeted by cheaters". — [Supercraft, 2026](https://crux.supercraft.host/blog/leaderboard-cheating-public-leaderboard-server-validation-2026/); [bugnet.io](https://bugnet.io/blog/how-to-fix-leaderboard-cheating-and-fake-scores) (search summaries)
- "The practical goal is not perfect prevention but raising the cost of cheating enough that it's not worth it, and catching the obvious cases." Unity forum view: "The only way to have a uncheatable leader board is to have a completely server authoritative game." — [bugnet.io](https://bugnet.io/blog/how-to-fix-leaderboard-cheating-and-fake-scores); [Unity Discussions](https://discussions.unity.com/t/preventing-fake-score-submissions/1528096) (search summaries)
- Open Hexagon (Vittorio Romeo, Steam; article dated 2021-11-10):
  - The game uploads a small replay (inputs, RNG seed, level, name) relying on deterministic gameplay.
  - Client timestamps were spoofable, so the server times the run from a start packet and an end packet.
  - Visual settings were tied into RNG calls so tampering changes the obstacle pattern and the server rejects the replay. Exchanging file hashes was considered and rejected as less practical.
  - Cheaters get a permanent leaderboard ban tied to their Steam ID.
  - Romeo said forging replays is possible but much harder, and that the measures are "not perfect".
  — [GIGAZINE, 2021-11-10](https://gigazine.net/gsc_news/en/20211110-open-hexagon-against-cheet)
- Encore's backend: score submission is a private endpoint reached from game servers, not clients. Scores outside a per-match limit (example `maxScorePerMatch = 50_000`) are rejected; "limits should follow from game design". Keep match records so suspicious scores can be reviewed and removed. — [Encore, 2026-11-18](https://encore.dev/articles/gaming-leaderboard-backend)
- Steam: "Writes: Trusted" blocks client score uploads, so only your server (Publisher key) can post. DeleteLeaderboardScore and ResetLeaderboard exist for cleanup. — [Steamworks: Leaderboards](https://partner.steamgames.com/doc/features/leaderboards); [ISteamLeaderboards Web API](https://partner.steamgames.com/doc/webapi/ISteamLeaderboards)
- Steam developers' actual responses to cheating have been resets (Megabonk, My Friend Pedro) and removal plus bans (Capcom, Monster Hunter Wilds). — see Section 2 sources: [PC Gamer](https://www.pcgamer.com/games/roguelike/after-cheaters-broke-steams-most-popular-roguelikes-leaderboards-its-dev-issued-a-fix-and-a-warning-cheaters-you-better-watch-your-ass-or-im-clapping-your-cheeks-back-to-the-shadow-realm-where-you-belong); [Steam Community](https://steamcommunity.com/app/557340/discussions/0/1640915206446843600)
- Supabase recommends CAPTCHA or Turnstile and IP rate limiting against mass creation of anonymous accounts. — [Supabase docs](https://supabase.com/docs/guides/auth/auth-anonymous)

### Inferences
- A tiered plan fitted to DungeonRaze:
  1. The server issues a run ID and start time when a cave is entered. It refuses submissions without a matching open run, and checks that the run's duration is plausible for the server-measured time.
  2. Bounds derived from the scoring rules: a hit pays at most the health it takes, and a kill bonus is paid once per enemy. A run's maximum score is therefore bounded by the enemies in the seeded cave times the top combo multiplier.
  3. Per-account and per-IP rate limits.
  4. Store the run's seed, build stamp and event summary. Flag outliers for manual review or a shadow ban.
  5. Later, record inputs for a fixed-step 60 Hz deterministic simulation and re-simulate the top N per board in a Worker or in Node. The project already has a seeded generator, `DF.sim` at a fixed 60 steps per second, and a host copy that runs the core simulation in Node and in a Worker (`COOP_HOST_SRC`), which is most of what replay checking needs. That is from the project's CLAUDE.md, not an external source.
- Signing scores with a key embedded in client JS gives no security: anyone can read the key from the page. The Godot docs make the same point about decompiled builds. A server-issued session token is the useful "signed session".
- In co-op the host page computes the run, so a host can forge the partner's score too. Co-op boards should be treated as lower-trust, or validated by re-simulation.

### Gaps
- No full indie postmortem with numbers (cheat rates, review effort) was found. Several sources above were read only through search summaries.
- Valve's own anti-cheat or moderation stance for leaderboards is not documented in the pages read.

## 6. Persisting data between builds: schema versioning and migrating saved records when balance changes (separate boards per season or version)

### Takeaway
The established pattern is to treat each leaderboard as scoped to a season, ruleset or version key, and to keep old boards readable as history rather than rescaling old scores. Raw run records are stored with the build and ruleset version they were played under, so they survive any balance change and can be recomputed or re-bucketed later. The database schema itself evolves with ordinary versioned SQL migrations.

### Cited Findings
- Encore makes the season part of the primary key and the cache key, "so each season is its own board". Old seasons remain queryable for rewards and history. — [Encore, 2026-11-18](https://encore.dev/articles/gaming-leaderboard-backend)
- Steam allows up to 10,000 leaderboards per app, created on demand with FindOrCreateLeaderboard, so a new board per version or season is the Steam-side equivalent. — [Steamworks: Leaderboards](https://partner.steamgames.com/doc/features/leaderboards)
- Steam Cloud warns that files uploaded under an OS restriction stay locked to that OS, and recommends cross-platform. Limits "may change over time". — [Steamworks: Steam Cloud](https://partner.steamgames.com/doc/features/cloud)
- Open Hexagon's replays are tied to deterministic game logic, so they only validate against the same rules and version. — [GIGAZINE, 2021-11-10](https://gigazine.net/gsc_news/en/20211110-open-hexagon-against-cheet)

### Inferences
- For DungeonRaze, store on every run: `build` (the existing `COOP_BUILD` hash), a hand-bumped `ruleset` (scoring version, raised when score rules or numbers change), the client schema version of the record JSON, and the raw facts. Raw facts include damage dealt, kills by type, time, grade and seed, as well as the final score. When balance changes, start new boards (for example `w:2026-W48:r3`) or mark old ones legacy. Never rewrite history in place. Raw facts allow a re-score later if wanted.
- Board identity is then (gate, mode, class or all, ruleset) × period. "All time" can mean all time within the current ruleset, plus a frozen hall-of-fame for each retired ruleset.
- Replays, if added, must store the build that made them, because a deterministic re-simulation only matches the same code. The server needs to keep old simulation builds, or accept that replays older than the current ruleset cannot be checked again.
- Local run records (the existing `06e_records.js` and ledger) can be uploaded once on account creation or upgrade as an "imported, unverified" set, kept off the ranked boards but shown in the player's own history.

### Gaps
- No primary source (GDC talk or engine docs) was found specifically on migrating saved game records across balance patches. The recommendations above are inferences from the season-key pattern.
- No source was found comparing per-version boards with score normalisation across versions.
