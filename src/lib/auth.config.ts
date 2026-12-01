import type { NextAuthConfig } from "next-auth";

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
export const authConfig = {
    trustHost: true,
    session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
    pages: {
        signIn: "/login",
    },
    providers: [],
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
} satisfies NextAuthConfig;
