/**
 * Signed session tokens for serverless hosting (Vercel). Each instance there has
 * its own database, so a session row saved by one is missing in the others. With
 * SESSION_SECRET set, the token itself carries the user and the sign-in time, and
 * any instance can check it.
 *
 * The catch: a signed token cannot be revoked. Signing out removes the cookie, but
 * a copy stays valid until it expires. Leave the variable unset on a single server.
 */
import { createHmac, timingSafeEqual } from "crypto";

const MIN_SECRET = 32;

export function sessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return null;
  if (secret.length < MIN_SECRET) throw new Error(`SESSION_SECRET needs at least ${MIN_SECRET} characters.`);
  return secret;
}

const sign = (payload: string, secret: string) => createHmac("sha256", secret).update(payload).digest("base64url");

export function createSignedToken(userId: string, createdAt: number, secret: string): string {
  const payload = Buffer.from(JSON.stringify({ userId, createdAt })).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

/** Null unless the token was signed with this secret. Expiry is the caller's job. */
export function readSignedToken(token: string, secret: string): { userId: string; createdAt: number } | null {
  const [payload, signature, ...rest] = token.split(".");
  if (!payload || !signature || rest.length) return null;
  const expected = Buffer.from(sign(payload, secret));
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  return JSON.parse(Buffer.from(payload, "base64url").toString()) as { userId: string; createdAt: number };
}
