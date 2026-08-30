/**
 * Shared-password gate for the whole app.
 *
 * A handful of staff share one password. There are no user accounts, so the
 * session cookie carries nothing but an expiry, signed with AUTH_SECRET. The
 * signature is what makes it trustworthy — without it anyone could set a
 * `makoons_session=ok` cookie by hand and walk straight in.
 *
 * Uses Web Crypto so the same code runs in middleware (Edge) and in server
 * actions (Node).
 */

export const SESSION_COOKIE = "makoons_session";

/** How long a sign-in lasts before the password is asked for again. */
export const SESSION_DAYS = 30;

const encoder = new TextEncoder();

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Compare without leaking how much of the value matched. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** `<expiry>.<signature>` — the cookie value handed to the browser. */
export async function createSessionToken(secret: string): Promise<string> {
  const expiry = String(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  return `${expiry}.${await hmac(secret, expiry)}`;
}

export async function isValidSessionToken(
  token: string | undefined,
  secret: string
): Promise<boolean> {
  if (!token) return false;
  const [expiry, signature] = token.split(".");
  if (!expiry || !signature) return false;

  const expected = await hmac(secret, expiry);
  if (!safeEqual(signature, expected)) return false;

  const expiresAt = Number(expiry);
  return Number.isFinite(expiresAt) && expiresAt > Date.now();
}

/** Does the deployment have what it needs to check passwords at all? */
export function authConfig() {
  const password = process.env.APP_PASSWORD;
  const secret = process.env.AUTH_SECRET;
  return {
    password,
    secret,
    configured: Boolean(password && secret),
    missing: [!password && "APP_PASSWORD", !secret && "AUTH_SECRET"].filter(
      Boolean
    ) as string[],
  };
}

export { safeEqual };
