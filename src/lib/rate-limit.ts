type Entry = { times: number[]; windowMs: number };

const MAX_KEYS = 10000;
const PRUNE_INTERVAL_MS = 60_000;
const buckets = new Map<string, Entry>();
let lastPrune = 0;

function prune(now: number) {
    if (now - lastPrune < PRUNE_INTERVAL_MS && buckets.size <= MAX_KEYS)
        return;
    lastPrune = now;
    for (const [key, entry] of buckets) {
        const newest = entry.times[entry.times.length - 1] ?? 0;
        if (now - newest >= entry.windowMs)
            buckets.delete(key);
    }
    for (const key of buckets.keys()) {
        if (buckets.size <= MAX_KEYS)
            break;
        buckets.delete(key);
    }
}

function recent(key: string, windowMs: number, now: number): number[] {
    return (buckets.get(key)?.times ?? []).filter((t) => now - t < windowMs);
}

function store(key: string, times: number[], windowMs: number) {
    buckets.delete(key);
    buckets.set(key, { times, windowMs });
}

export function allow(key: string, limit: number, windowMs: number): boolean {
    const now = Date.now();
    prune(now);
    const times = recent(key, windowMs, now);
    if (times.length >= limit) {
        store(key, times, windowMs);
        return false;
    }
    times.push(now);
    store(key, times, windowMs);
    return true;
}

export function blocked(key: string, limit: number, windowMs: number): boolean {
    return recent(key, windowMs, Date.now()).length >= limit;
}

export function record(key: string, windowMs: number) {
    const now = Date.now();
    prune(now);
    const times = recent(key, windowMs, now);
    times.push(now);
    store(key, times, windowMs);
}

export function clientIp(headers: Headers): string {
    const cloudflare = headers.get("cf-connecting-ip")?.trim();
    if (cloudflare)
        return cloudflare;
    const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS) || 1);
    const forwarded = (headers.get("x-forwarded-for") ?? "")
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
    if (forwarded.length > 0)
        return forwarded[Math.max(0, forwarded.length - hops)];
    return headers.get("x-real-ip")?.trim() || "unknown";
}
