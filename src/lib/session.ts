import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

const TTL_MS = 60_000;
const MAX_KNOWN = 5000;
const globalState = globalThis as unknown as { __harfKnownUsers?: Map<string, number> };
const known: Map<string, number> = (globalState.__harfKnownUsers ??= new Map<string, number>());

export async function getSession() {
    const session = await auth();
    const id = session?.user?.id;
    if (!session || !id)
        return null;
    const now = Date.now();
    const seen = known.get(id);
    if (seen !== undefined && now - seen < TTL_MS)
        return session;
    const found = await prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!found) {
        known.delete(id);
        return null;
    }
    if (known.size >= MAX_KNOWN)
        known.clear();
    known.set(id, now);
    return session;
}
