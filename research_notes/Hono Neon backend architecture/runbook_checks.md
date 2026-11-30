# Runbook checks against official docs (read 2026-11-30)

How this was read: every page was fetched on 2026-11-30 through a fetch tool
that turns the page into text and answers from it. Text in "double quotes" is
what the tool returned as the page's own words; it caps a single quote at 125
characters, so some long sentences arrive in pieces (joined with "..."). Lines
without quotes are the tool's description of the page, not the page's words.
Dates are the page's own "Last updated" line or its `dateModified` metadata;
"no date" means the page shows none (Google help pages show only "©2026 Google").
"Not settled" means the pages read did not answer the point. 7 web searches used.

---

## 1. Neon project creation

Sources:
- https://neon.com/docs/manage/projects (Last updated: 2026-11-29)
- https://neon.com/docs/get-started/signing-up (Last updated: 2026-10-09)
- https://neon.com/docs/postgresql/postgres-version-support (Last updated: 2026-11-20)
- https://neon.com/pricing (no date)

**Fields.** Console: **New Project** -> **Project name** and **Region** -> **Services** -> **Create project**.
There is no separate cloud-provider field: the page says "the cloud provider is part of the region."
Project names are limited to 64 characters. Under **Services** the **Postgres database** service is
on by default and is expanded to set the **Postgres version**; where the region supports them,
Object storage, Functions, AI gateway and Neon Auth can also be enabled.
(The signing-up page does not describe the form: it "assumes you've already signed up and created a project.")

**Default Postgres version: 18.** "Postgres 18 is the default version for new projects."
"Neon currently supports Postgres 14, 15, 16, 17, 18, and 19." "To use Postgres 19, select it when you
create a project." (version-support page). The projects page itself does not state the default.

**Payment card: not needed for Free.** "The Free plan is permanent (not a trial); no credit card required."
(pricing page). Buying AI Gateway prepaid credits on Free does need a card. Free limits on the pricing
page: 100 projects, 100 CU-hours per project per month, 1 GB storage per project (20 GB total),
10 branches per project.

**Default branch name (important for the runbook).** A project made in the Console has a root branch
named `production`, not `main`; `main` is the name when the project is made by the CLI or API
(signing-up page and branches page say the same).

**Default database:** "If you did not specify your own database name when creating the project, the
database created is named `neondb`." (projects page).

## 2. Neon roles

Sources:
- https://neon.com/docs/manage/roles (Last updated: 2026-11-27)
- https://neon.com/docs/manage/database-access (Last updated: 2026-11-21)

**Console vs SQL: yes, different.**
- "Roles created in the Neon Console or Neon API are also assigned the `neon_superuser` role." (database-access)
- Neon CLI `neon roles create` also grants `neon_superuser` unless `--access` is passed (both pages).
- SQL-created roles: "Roles created with SQL from clients like psql, pgAdmin, or the Neon SQL Editor are only
  granted the basic public schema privileges" ... "These users must be selectively granted permissions for each
  database object." (roles); "These users are not assigned the neon_superuser role." (database-access)

**Password rules.**
- "A password must have a minimum entropy of 60 bits." (roles)
- "Passwords must be supplied in plain text but are encrypted when stored. Hashed passwords are not supported." (roles)
- database-access, for its SQL examples: "The password should have at least 12 characters with a mix of
  lowercase, uppercase, number, and symbol characters."
- Console role creation generates the password: "Click **Create**. The role is created and you are provided with
  the password for the role." A console reset makes a new password; to choose one, run
  `ALTER ROLE role_name WITH PASSWORD 'new_password';`. "A password reset takes effect immediately."

**Console steps (roles page):** select project -> select branch -> under **Postgres database** select **Roles**
-> "Click **Add role**." -> enter name (branch preselected) -> **Create**.

**Which roles show in the console: not settled.** The roles page says only that the Roles section shows "the
roles on the branch"; neither page says whether SQL-created roles are listed.

**SQL Editor: yes.** Both pages tell you to issue `CREATE ROLE` "from a client such as psql, pgAdmin, or the
Neon SQL Editor" (roles) / "Connect to your database from an SQL client such as psql, pgAdmin, or the Neon SQL
Editor" (database-access). Example from database-access: `CREATE ROLE readonly_user1 WITH LOGIN PASSWORD '<password>';`

**Default owner role:** "Each Neon project is created with a Postgres role that is named for your database."
"For example, if your database is named `neondb`, the project is created with a role named `neondb_owner`."
(database-access)

## 3. Neon Connect dialog

Source: https://neon.com/docs/connect/connect-from-any-app (Last updated: 2026-09-16)

- "You can find the connection details for your database by clicking the **Connect** button in the Console nav."
- "Select a branch, a compute, a database, and a role."
- Direct string: "If needed, you can get direct database connection details from the modal disabling the
  **Connection pooling** toggle." The pooled host carries `-pooler` ("which adds a `-pooler` option to your
  connection string"); the direct host lacks it.
- Example string on the page, in parts: `postgresql://alex:AbC123dEf` @ `ep-cool-darkness-a1b2c3d4-pooler.us-east-2.aws.neon.tech`
  `/dbname` `?sslmode=require&channel_binding=require`. So **yes**, the example carries
  `sslmode=require&channel_binding=require`. The page does not explain `channel_binding`. "Neon requires that all
  connections use SSL/TLS encryption".
- This page does not name `neondb` / `neondb_owner` (its examples use `alex` and `dbname`); those names come from
  item 1 and 2 sources.

## 4. Neon branches

Source: https://neon.com/docs/manage/branches (Last updated: 2026-11-29)

**Console steps:** select project -> **Branches** in sidebar -> **New branch** -> choose **Parent branch** ->
name (blank = generated) -> what to include: "Current data", "Past data", "Schema only" or "Anonymized data" ->
auto-deletion (**on by default with 1 day selected**: the runbook must turn this off for a lasting `dev`
branch) -> **Create**. The flow ends by showing the new branch's connection details.

**Parent:** in a Console-made project the parent will be `production`, not `main` (see item 1).

**Own compute and host: partly settled.** "You connect to a branch through a compute associated with it", and the
connection string includes "the compute hostname (it starts with `ep-`)". The API example returns a separate
endpoint host for the new branch. The page does not say in so many words that a Console-made branch always gets
its own compute and host: not settled beyond this.

**Roles and passwords: copied.** "When creating a new branch, the branch will have the same Postgres roles and
passwords as the parent branch." Databases being copied is not stated outright (not settled, though a "Current
data" branch is a copy of the parent).

## 5. Cloudflare's Hyperdrive + Neon guide

Source: https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-database-providers/neon/
(dateModified 2026-04-21)

Section 1, word for word:
1. "Go to the Neon dashboard and select the project (database) you wish to connect to."
2. "Select Roles from the sidebar and select New Role." "Enter hyperdrive-user as the name (or your preferred name)
   and copy the password."
3. "Select Dashboard from the sidebar > go to the Connection Details pane" ... "ensure you have selected the branch,
   database and role (for example, hyperdrive-user) that Hyperdrive will connect through."
4. "Select the psql and uncheck the connection pooling checkbox." "Note down the connection string (starting with
   postgres://hyperdrive-user@...) from the text box."

So the role is **`hyperdrive-user`, made in the Neon console** (therefore a `neon_superuser` member, per item 2);
the guide has no `CREATE ROLE` SQL. It uses the **direct** (non-pooled) string.

Section 2: gather host, port, user, password, database; create the config in the dashboard (Hyperdrive ->
**Create Configuration**) or with
`npx wrangler hyperdrive create <NAME_OF_HYPERDRIVE_CONFIG> --connection-string="postgres://user:password@HOSTNAME_OR_IP_ADDRESS:PORT/database_name"`;
add the printed binding (`HYPERDRIVE`, with the config id). Hyperdrive tests the credentials before creating.

Section 3: `npm i pg@>8.16.3` (minimum node-postgres 8.16.3), `npm i -D @types/pg`; `nodejs_compat` flag and a
current compatibility date; a `Client` per request from `env.HYPERDRIVE.connectionString`. It recommends pg or
Postgres.js, not the Neon serverless driver.

**Mismatch to flag:** the guide's UI words ("New Role", Dashboard > "Connection Details pane", "uncheck the
connection pooling checkbox") are older than Neon's current docs ("Add role" under Postgres database > Roles;
**Connect** button; "Connection pooling" toggle). Follow Neon's current wording in the runbook. The guide does not
mention a second, cache-disabled config.

## 6. Resend without a verified domain

Sources:
- https://resend.com/docs/knowledge-base/403-error-resend-dev-domain (no date)
- https://resend.com/docs/dashboard/domains/introduction (no date)
- https://resend.com/docs/introduction (no date)

**Only to the account owner's address.**
- "The `resend.dev` domain is only available for testing purposes" ... "can only send emails to the email address
  associated with your Resend account."
- Error text: "You can only send testing emails to your own email address (your-email-address@domain.com)."
  "To send emails to other recipients, please verify a domain at resend.com/domains, and change" "the `from`
  address to an email using this domain."
- This holds regardless of plan as far as the page says (it names no plan).

**workers.dev as a sending domain: no, by Resend's own rule.** "Resend sends emails using a domain you own (i.e.,
not a shared or public domain)." (domains introduction). The introduction lists as a prerequisite "Your own domain,
verified with Resend." No page read mentions workers.dev by name, and the DNS records needed are on the
add-a-domain pages, not read here.

## 7. Google OAuth client

Sources:
- https://support.google.com/cloud/answer/15549257 "Manage OAuth Clients" (no date)
- https://developers.google.com/identity/protocols/oauth2/web-server (no date)
- https://support.google.com/cloud/answer/13463073 "OAuth App Verification Help Center" (no date)
- https://support.google.com/cloud/answer/15549945 "Manage App Audience" (no date)
- https://support.google.com/cloud/answer/15549049 "Manage OAuth App Branding" (no date)
- https://support.google.com/cloud/answer/13464321 "Verification requirements" (no date)
- https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification (no date)
- https://developers.google.com/identity/protocols/oauth2/production-readiness/policy-compliance (no date)

**Creating the client** (15549257): Google Auth Platform **Clients** page -> **CREATE CLIENT** -> type **Web
application** -> fill fields -> **CREATE**. Changes "can take from 5 minutes to a few hours to take effect."

**workers.dev redirect URI: allowed by the written rules, not named.** Rules for redirect URIs (15549257 and
web-server): HTTPS ("Redirect URIs must use the HTTPS scheme, not plain HTTP."), no raw IPs, host TLD on the public
suffix list, not googleusercontent.com, no URL shorteners, no userinfo, fragment, path traversal, open redirects or
wildcards. `https://dungeon-raze.dungeon-raze.workers.dev/api/auth/callback/google` breaks none of them. No page
says workers.dev is accepted or refused by name. But the Branding page says "Google restricts your OAuth 2.0
application to using Authorized Domains" and "Add your Authorized Domains before you add your redirect or origin
URIs", so in practice the redirect's domain goes into Authorized domains (next point).

**Publishing with only openid/email/profile.**
- App verification is not mandatory: "If your app utilizes only non-sensitive scopes, it is not mandatory for your
  app to complete the app verification process." (13463073)
- Brand verification is only for showing the name and logo: "Your brand must be verified if you want your
  application logo and application name" ... and "Without verification, only your application domain will be
  visible to users." (15549049). The brand-verification page says it applies to apps that are External,
  Published and want to "display a logo or display name on the OAuth consent screen."
- But: homepage and privacy links: "These links are required for all external production apps." and "The homepage
  must be hosted on a verified domain you own." (15549049). Verification requirements: "You must verify that you
  own all domains listed in your Authorized domains section of the OAuth consent screen editor." "An account listed
  as a project owner or editor on your GCP account must verify ownership of the authorized domain using Google
  Search Console." (13464321, stated under brand verification).
- **Not settled:** whether pressing "Publish app" with only non-sensitive scopes and no brand verification is
  blocked when the authorized domain is unverified. The pages read say verification is optional for this case but
  also say production external apps need homepage/privacy links on a verified domain. Not resolved.

**Can a workers.dev subdomain be an authorized domain / verified in Search Console: not settled.** The Branding
page says "you can use any Top Private Domain as an Authorized Domain" (linking to Guava's definition; it does not
mention the public suffix list). Policy-compliance: "If your project uses a service provider with a common, shared
domain" ... "we recommend that you enable configurations that would allow use of your own domain." and "Some
providers offer to map their services to a subdomain of a domain you already own." It also tells you to "identify
any domains that you don't own and would therefore be unable to verify." A search snippet of the OAuth FAQ
(9110914) says: "If a third-party service provider owns your domain, then you need to provide a detailed
justification for us to validate it." (that sentence was not in the fetched part of the page). No page says
workers.dev can or cannot be verified.

**Testing status limits** (15549945):
- "are limited to up to 100 test users listed in the OAuth consent screen."
- "Authorizations by a test user will expire seven days from the time of consent."
- "The only exception to this behavior is if your app requests a subset of the following: name, email address, and
  user profile" ... "their authorizations will not expire after 7 days." Search result text of the same page adds
  that for such requests "your users do not need to be in the trusted user list, they will not see a warning
  message". So with only openid/email/profile, the 100-test-user list and the 7-day expiry do not apply.
- Brand verification is not required "while its publishing status is Testing" (15549049).

## 8. Discord OAuth redirect URI

Sources:
- https://discord.com/developers/docs/topics/oauth2 -> 301 to https://docs.discord.com/developers/topics/oauth2 (no date)
- https://docs.discord.com/developers/discord-social-sdk/development-guides/account-linking-on-web (no date)

**Where:** the OAuth2 reference does not say; it calls `redirect_uri` "whatever URL you registered when creating
your application". The account-linking guide gives the steps:
1. "Open the Developer Portal and select your application"
2. "Go to the **OAuth2** section in the left sidebar"
3. "Under **Redirects**, add the URL on your site that will handle the OAuth2 callback" "(e.g., `https://yoursite.com/auth/discord/callback`)"
4. "Save your changes"

"The redirect URI you use when building authorization links must exactly match one of the URIs on this list,"
"including trailing slashes."

**Any https URL / workers.dev: not settled by name.** No page lists allowed hosts. The account-linking guide:
"Account linking requires that your redirect URIs use HTTPS." "HTTP redirect URIs are not permitted in
production." Nothing read forbids a workers.dev host.

Endpoints (OAuth2 reference): authorize `https://discord.com/oauth2/authorize`, token
`https://discord.com/api/oauth2/token` (form-encoded only). Scopes: identify "allows `/users/@me` without `email`";
email "enables `/users/@me` to return an `email`".

## 9. Cloudflare Turnstile hostnames

Sources:
- https://developers.cloudflare.com/turnstile/plans/ (dateModified 2026-08-14)
- https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/ (dateModified 2026-04-27)
- https://developers.cloudflare.com/turnstile/get-started/ (dateModified 2026-11-16)
- https://developers.cloudflare.com/turnstile/get-started/widget-management/dashboard/ (dateModified 2026-04-16)

**20 widgets on Free: yes.** "Free users are limited to 20 widgets per account." Table: "Number of widgets | Up to
20 widgets | Unlimited". Also "Hostname management | 10 hostnames per widget | Maximum of 200 hostnames per widget";
"Any hostname widget (no preconfigured hostnames) | No | Yes".

**workers.dev hostname: not settled.** No page names workers.dev (or pages.dev, localhost). What the pages do say:
"You can use Turnstile on any website, regardless of whether it is proxied through the Cloudflare network."
(get-started); hostnames may be "standalone hostnames or leverage zones registered to your Cloudflare account";
"The hostname must be fully qualified domain names (FQDNs)"; "Wildcard characters (such as `*`) are not supported in
the hostname field."; "adding a hostname automatically authorizes all of its subdomains."; schemes, ports and paths
are rejected. `dungeon-raze.dungeon-raze.workers.dev` fits all of these, but no page confirms it.

Dashboard steps: Turnstile -> **Add widget** -> Widget name, Hostname management, Widget mode (Managed,
Non-Interactive, Invisible), optional Pre-clearance -> save, copy sitekey and secret key. Region is chosen at
creation and cannot be changed (get-started).

## 10. Workers wrangler.jsonc

Sources:
- https://developers.cloudflare.com/workers/wrangler/configuration/ (no date shown in the fetched text)
- https://developers.cloudflare.com/workers/observability/logs/workers-logs/ (dateModified 2026-11-30)

**Keeping no request logs.**
- `observability.enabled`: "Shorthand for `logs.enabled`. When set to `true` on a Worker, logs for the Worker are
  persisted." "Defaults to `true` for all new Workers." `logs.enabled`: "Whether logs for the Worker are
  persisted." So **`"observability": { "enabled": false }` is the setting that stops Workers Logs being stored**,
  and it must be written explicitly, since new Workers default to on ("All newly created Workers will come with the
  observability setting enabled by default." - workers-logs page).
- `logs.invocation_logs: false` is **not** enough: "Invocation logs can be disabled in wrangler by adding the
  `invocation_logs = false` configuration." An invocation log is the per-request record ("Each Workers invocation
  returns a single invocation log that contains details such as the Request"); the page does not say this also
  stops `console.log` output being stored (not settled), so it only removes the request record.
- Neither page says, in so many words, what `enabled: false` does beyond not persisting logs (for example to
  traces): not settled. Live streaming is separate: "To stream live logs without turning on Workers Logs, use
  `wrangler tail` or the dashboard live view."
- Free plan retention if left on: "Workers Free | 200,000 per day | 3 Days" (the page's limits table also says
  "7 Days" maximum retention for all plans; the page contradicts itself).

**`assets.run_worker_first` with `["/api/*"]`: valid.** "Can be a boolean (`true`/ `false`) or an array of route
pattern strings with support for glob patterns (`*`)" "and exception patterns (`!` prefix)." "Patterns must begin
with `/` or `!/`. Supports at most 100 entries (duplicates count toward the limit)." The page's example uses
`"/api/*"` with the comment "API calls go to Worker first" (and `"!/api/docs/*"` as an exception).

**`triggers.crons`:** "An array of `cron` expressions." Example: `"triggers": { "crons": ["* * * * *"] }`.
"To disable a Cron Trigger, set `crons = []`. Commenting out the `crons` key will not disable a Cron Trigger."

**`secrets.required`:** `secrets`: "Declares the secret names your Worker requires." "Used for validation during
local development and deploy, and as the source of truth for type generation." `required`: "A list of secret names
that must be set to deploy your Worker." On deploy, `wrangler deploy` and `wrangler versions upload` check them and
if any are missing "the command fails with an error listing which secrets need to be set." No "experimental" note
was found. The minimum Wrangler version for `secrets` was not read (not settled).

**Hyperdrive binding** (config page): `"hyperdrive": [{ "binding": "<BINDING_NAME>", "id": "<ID>" }]`.
