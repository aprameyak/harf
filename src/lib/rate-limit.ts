type Entry = { times: number[]; windowMs: number };
export type Reservation = { slots: { key: string; at: number }[] };

const MAX_KEYS = 10000;
const MAX_KEY_LENGTH = 300;
const PRUNE_INTERVAL_MS = 60_000;
const buckets = new Map<string, Entry>();
let lastPrune = 0;

function cap(key: string): string {
    return key.length > MAX_KEY_LENGTH ? key.slice(0, MAX_KEY_LENGTH) : key;
}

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

export function allow(rawKey: string, limit: number, windowMs: number): boolean {
    const key = cap(rawKey);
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

export function reserve(specs: { key: string; limit: number; windowMs: number }[]): Reservation | null {
    const now = Date.now();
    prune(now);
    const keyed = specs.map((spec) => ({ ...spec, key: cap(spec.key) }));
    for (const spec of keyed) {
        if (recent(spec.key, spec.windowMs, now).length >= spec.limit)
            return null;
    }
    for (const spec of keyed) {
        const times = recent(spec.key, spec.windowMs, now);
        times.push(now);
        store(spec.key, times, spec.windowMs);
    }
    return { slots: keyed.map((spec) => ({ key: spec.key, at: now })) };
}

export function release(reservation: Reservation) {
    for (const slot of reservation.slots) {
        const entry = buckets.get(slot.key);
        if (!entry)
            continue;
        const index = entry.times.indexOf(slot.at);
        if (index >= 0)
            entry.times.splice(index, 1);
    }
}

export function clientIp(headers: Headers): string | null {
    if (process.env.TRUST_CLOUDFLARE === "1") {
        const cloudflare = headers.get("cf-connecting-ip")?.trim();
        if (cloudflare)
            return cloudflare;
    }
    const hops = Math.floor(Number(process.env.TRUSTED_PROXY_HOPS) || 0);
    if (hops < 1)
        return null;
    const forwarded = (headers.get("x-forwarded-for") ?? "")
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
    if (forwarded.length < hops)
        return null;
    return forwarded[forwarded.length - hops];
}
