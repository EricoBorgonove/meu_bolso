import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  getSessionSecretBytes,
  verifySessionToken,
} from "@/lib/auth/session";

const protectedPrefixes = ["/dashboard", "/transacoes", "/orcamentos", "/cartoes"] as const;

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const secret = getSessionSecretBytes();
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  const isProtected = protectedPrefixes.some((p) => pathname.startsWith(p));
  const isAuthPage =
    pathname.startsWith("/auth/login") || pathname.startsWith("/auth/register");

  if (isProtected) {
    if (!secret) {
      return NextResponse.redirect(new URL("/auth/login?error=config", request.url));
    }
    if (!token) {
      return NextResponse.redirect(new URL("/auth/login", request.url));
    }
    const session = await verifySessionToken(token, secret);
    if (!session) {
      return NextResponse.redirect(new URL("/auth/login", request.url));
    }
  }

  if (isAuthPage && token && secret) {
    const session = await verifySessionToken(token, secret);
    if (session) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
