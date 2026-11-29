import { betterAuth } from "better-auth/minimal";   // minimal = no Kysely in the bundle
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { anonymous } from "better-auth/plugins/anonymous";
import { magicLink } from "better-auth/plugins/magic-link";
import { emailOTP } from "better-auth/plugins/email-otp";
import { bearer } from "better-auth/plugins/bearer";
import * as schema from "./db/schema";

export type AuthEnv = { BETTER_AUTH_SECRET: string; BETTER_AUTH_URL: string; COOKIE_CACHE?: string; RATE_LIMIT?: string };
export const linkLog: any[] = [];   // proto only: what onLinkAccount saw

// Built per request: env and the db client only exist inside the request on Workers.
export function createAuth(env: AuthEnv, db: any, opts: { onLink?: (a: any) => Promise<void> } = {}) {
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: { enabled: true },
    trustedOrigins: ["http://localhost:8787"],
    advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
    session: { cookieCache: { enabled: env.COOKIE_CACHE === "1", maxAge: 300, strategy: "compact" } },
    rateLimit: { enabled: env.RATE_LIMIT !== "0", storage: "database", window: 60, max: 100 },
    // PROTO ONLY: Google with a fake ID-token check, so /sign-in/social and /link-social
    // can be driven by curl without a real provider. Never ship this.
    socialProviders: {
      google: {
        clientId: "fake-client-id", clientSecret: "fake",
        verifyIdToken: async () => true,
        getUserInfo: async (t: any) => {
          const [sub, email] = String(t.idToken).split("|");
          return { user: { id: sub, email, emailVerified: true, name: "G " + sub }, data: { sub, email, email_verified: true } };
        },
      },
    },
    account: { accountLinking: { enabled: true, trustedProviders: ["google"], allowDifferentEmails: true } },
    plugins: [
      anonymous({
        onLinkAccount: async ({ anonymousUser, newUser }) => {
          const rec = { from: anonymousUser.user.id, to: newUser.user.id, at: new Date().toISOString() };
          console.log("[onLinkAccount]", JSON.stringify(rec));
          linkLog.push(rec);
          await opts.onLink?.({ anonymousUser, newUser });
        },
      }),
      magicLink({ sendMagicLink: async ({ email, url }) => console.log(`[magic-link] to=${email} url=${url}`) }),
      emailOTP({ sendVerificationOTP: async ({ email, otp, type }) => console.log(`[email-otp] to=${email} type=${type} otp=${otp}`) }),
      bearer(),
    ],
  });
}
