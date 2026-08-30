import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, isValidSessionToken } from "@/lib/auth";

/**
 * Everything behind the shared password, including the API routes — /api/export
 * and /api/receipt hand out student contact details and fee history, so gating
 * only the pages would leave the data reachable.
 *
 * Fails closed: with AUTH_SECRET unset nothing validates, so the app stays shut
 * rather than silently serving records to anyone. The login page explains what
 * is missing.
 */
export async function middleware(request: NextRequest) {
  const secret = process.env.AUTH_SECRET;
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  if (secret && (await isValidSessionToken(token, secret))) {
    return NextResponse.next();
  }

  const login = new URL("/login", request.url);
  // Send them back where they were headed once they are in.
  const from = request.nextUrl.pathname + request.nextUrl.search;
  if (from && from !== "/") login.searchParams.set("from", from);

  return NextResponse.redirect(login);
}

export const config = {
  matcher: [
    /*
     * Everything except:
     *  - /login            the gate itself
     *  - /_next/static     build output
     *  - /_next/image      image optimiser
     *  - favicon / icons   so the tab icon still loads on the login page
     */
    "/((?!login|_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|robots.txt).*)",
  ],
};
