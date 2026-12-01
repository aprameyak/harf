import { NextResponse } from "next/server";
import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";
import { CLIENT_ID_COOKIE } from "@/lib/client-id";
const PUBLIC_PATHS = ["/login", "/signup", "/forgot-password", "/reset-password"];
const { auth } = NextAuth(authConfig);
export default auth((req) => {
    const path = req.nextUrl.pathname;
    if (PUBLIC_PATHS.includes(path)) {
        const response = NextResponse.next();
        if (!req.cookies.get(CLIENT_ID_COOKIE)) {
            response.cookies.set(CLIENT_ID_COOKIE, crypto.randomUUID(), {
                httpOnly: true,
                sameSite: "lax",
                secure: process.env.NODE_ENV === "production",
                path: "/",
                maxAge: 60 * 60 * 24 * 365,
            });
        }
        return response;
    }
    if (!req.auth) {
        const url = new URL("/login", req.nextUrl.origin);
        url.searchParams.set("callbackUrl", req.nextUrl.pathname + req.nextUrl.search);
        return NextResponse.redirect(url);
    }
    return NextResponse.next();
});
export const config = {
    matcher: [
        "/login",
        "/signup",
        "/forgot-password",
        "/reset-password",
        "/learn/:path*",
        "/lesson/:path*",
        "/progress/:path*",
        "/review/:path*",
        "/practice/:path*",
        "/onboarding/:path*",
        "/admin/:path*",
    ],
};
