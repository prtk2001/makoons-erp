"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  SESSION_COOKIE,
  SESSION_DAYS,
  authConfig,
  createSessionToken,
  safeEqual,
} from "@/lib/auth";

export type SignInResult = { ok: true } | { ok: false; error: string };

/**
 * Check the shared password and, if it matches, set the signed session cookie.
 *
 * Returns a result rather than redirecting so the form can show why a sign-in
 * failed; the caller navigates on success.
 */
export async function signIn(password: string): Promise<SignInResult> {
  const config = authConfig();

  if (!config.configured) {
    return {
      ok: false,
      error: `Not configured on the server: ${config.missing.join(" and ")} must be set.`,
    };
  }

  const entered = (password || "").trim();
  if (!entered) return { ok: false, error: "Enter the password." };

  if (!safeEqual(entered, config.password!)) {
    // Slow repeated guesses down a little. Vercel's firewall is the answer if
    // you ever need real rate limiting.
    await new Promise((r) => setTimeout(r, 600));
    return { ok: false, error: "Incorrect password." };
  }

  cookies().set(SESSION_COOKIE, await createSessionToken(config.secret!), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });

  return { ok: true };
}

export async function signOut() {
  cookies().delete(SESSION_COOKIE);
  redirect("/login");
}
