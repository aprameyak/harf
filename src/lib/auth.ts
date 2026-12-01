import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { prisma } from "@/lib/db";
import { z } from "zod";
import { allow, beginAttempt, clearFailures, clientIp, endAttempt, failureCount, failureDelayMs, recordFailure, release, reserve, sourceKey } from "@/lib/rate-limit";
class RateLimited extends CredentialsSignin {
    code = "rate_limited";
}
const DUMMY_HASH = "$2b$10$0Dz/T4NXcPPDuhNGPi3pHOn3tyEHOH8PgauiSfbovcEoRHhjOdmDC";
const MAX_PARALLEL_LOGINS = 5;
const authSecret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? "";
if (process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build" &&
    (authSecret.length < 16 || authSecret === "generate-a-long-random-secret")) {
    throw new Error("AUTH_SECRET must be set to a long random value in production");
}
declare module "next-auth" {
    interface User {
        role?: string;
        isGuest?: boolean;
    }
    interface Session {
        user: {
            id: string;
            email?: string | null;
            name?: string | null;
            image?: string | null;
            role?: string;
            isGuest?: boolean;
        };
    }
}
declare module "@auth/core/jwt" {
    interface JWT {
        id?: string;
        role?: string;
        isGuest?: boolean;
    }
}
export const { handlers, auth, signIn, signOut } = NextAuth({
    trustHost: true,
    session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
    pages: {
        signIn: "/login",
    },
    providers: [
        Credentials({
            id: "credentials",
            name: "Email",
            credentials: {
                email: { label: "Email", type: "email" },
                password: { label: "Password", type: "password" },
            },
            async authorize(credentials, request) {
                const parsed = z
                    .object({ email: z.string().trim().email().max(254), password: z.string().min(6).max(128) })
                    .safeParse(credentials);
                if (!parsed.success)
                    return null;
                const email = parsed.data.email.toLowerCase();
                const ip = clientIp(request.headers);
                const windowMs = 15 * 60_000;
                const reservation = reserve(ip
                    ? [
                        { key: `login:${ip}:${email}`, limit: 8, windowMs },
                        { key: `login:ip:${ip}`, limit: 40, windowMs },
                    ]
                    : []);
                if (!reservation)
                    throw new RateLimited();
                const failKey = `login:fail:${email}`;
                const others = beginAttempt(failKey, MAX_PARALLEL_LOGINS);
                if (others === null) {
                    release(reservation);
                    throw new RateLimited();
                }
                try {
                    const delay = failureDelayMs(failureCount(failKey, windowMs) + others);
                    if (delay > 0)
                        await new Promise((resolve) => setTimeout(resolve, delay));
                    const user = await prisma.user.findUnique({
                        where: { email },
                    });
                    const valid = await compare(parsed.data.password, user?.passwordHash ?? DUMMY_HASH);
                    if (!user?.passwordHash || !valid) {
                        recordFailure(failKey, windowMs);
                        return null;
                    }
                    release(reservation);
                    clearFailures(failKey);
                    return {
                        id: user.id,
                        email: user.email,
                        name: user.name,
                        role: user.role,
                        isGuest: user.isGuest,
                    };
                }
                finally {
                    endAttempt(failKey);
                }
            },
        }),
        Credentials({
            id: "guest",
            name: "Guest",
            credentials: {},
            async authorize(_credentials, request) {
                const source = sourceKey(request.headers);
                const hourlyCap = Math.max(1, Number(process.env.GUEST_HOURLY_CAP) || 2000);
                const permitted = allow(`guest:${source.key}`, 20, 60_000) && allow("guest:hour", hourlyCap, 60 * 60_000);
                if (!permitted)
                    throw new RateLimited();
                const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
                const staleBefore = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
                await prisma.user.deleteMany({
                    where: {
                        isGuest: true,
                        OR: [
                            { updatedAt: { lt: staleBefore } },
                            { updatedAt: { lt: dayAgo }, lessonProgress: { none: {} } },
                        ],
                    },
                });
                const guest = await prisma.user.create({
                    data: {
                        name: "Guest",
                        isGuest: true,
                        onboardingDone: false,
                    },
                });
                return {
                    id: guest.id,
                    name: guest.name,
                    role: "learner",
                    isGuest: true,
                };
            },
        }),
    ],
    callbacks: {
        async jwt({ token, user }) {
            if (user) {
                token.id = user.id;
                token.role = user.role;
                token.isGuest = user.isGuest;
            }
            return token;
        },
        async session({ session, token }) {
            if (session.user) {
                session.user.id = token.id as string;
                session.user.role = token.role as string;
                session.user.isGuest = token.isGuest as boolean;
            }
            return session;
        },
    },
});
