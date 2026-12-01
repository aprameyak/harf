import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { prisma } from "@/lib/db";
import { z } from "zod";
import { allow, blocked, clientIp, record } from "@/lib/rate-limit";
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
                const ip = clientIp(request.headers);
                const parsed = z
                    .object({ email: z.string().email(), password: z.string().min(6) })
                    .safeParse(credentials);
                if (!parsed.success)
                    return null;
                const email = parsed.data.email.toLowerCase();
                const windowMs = 15 * 60_000;
                const pairKey = `login:${ip}:${email}`;
                const ipKey = `login:${ip}`;
                const emailKey = `login:${email}`;
                if (blocked(pairKey, 8, windowMs) ||
                    blocked(ipKey, 40, windowMs) ||
                    blocked(emailKey, 100, windowMs))
                    return null;
                const fail = () => {
                    record(pairKey, windowMs);
                    record(ipKey, windowMs);
                    record(emailKey, windowMs);
                    return null;
                };
                const user = await prisma.user.findUnique({
                    where: { email },
                });
                if (!user?.passwordHash)
                    return fail();
                const valid = await compare(parsed.data.password, user.passwordHash);
                if (!valid)
                    return fail();
                return {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    role: user.role,
                    isGuest: user.isGuest,
                };
            },
        }),
        Credentials({
            id: "guest",
            name: "Guest",
            credentials: {},
            async authorize(_credentials, request) {
                if (!allow(`guest:${clientIp(request.headers)}`, 20, 60_000))
                    return null;
                const staleBefore = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
                await prisma.user.deleteMany({
                    where: {
                        isGuest: true,
                        createdAt: { lt: staleBefore },
                        lessonProgress: { none: {} },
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
