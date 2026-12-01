type Entry = { times: number[]; windowMs: number };
export type Reservation = { slots: { key: string; at: number }[] };

export const MAX_KEYS = 50000;
const MAX_KEY_LENGTH = 300;
const PRUNE_INTERVAL_MS = 60_000;
const buckets = new Map<string, Entry>();
let lastPrune = 0;

function cap(key: string): string {
    return key.length > MAX_KEY_LENGTH ? key.slice(0, MAX_KEY_LENGTH) : key;
}

function prune(now: number) {
    const interval = buckets.size >= MAX_KEYS ? 5_000 : PRUNE_INTERVAL_MS;
    if (now - lastPrune < interval)
        return;
    lastPrune = now;
    for (const [key, entry] of buckets) {
        const newest = entry.times[entry.times.length - 1] ?? 0;
        if (now - newest >= entry.windowMs)
            buckets.delete(key);
    }
}

function tableFull(key: string): boolean {
    return !buckets.has(key) && buckets.size >= MAX_KEYS;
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
    if (tableFull(key))
        return false;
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
        if (tableFull(spec.key) || recent(spec.key, spec.windowMs, now).length >= spec.limit)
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

const PLATFORM_VARS = ["VERCEL", "RENDER", "FLY_APP_NAME", "RAILWAY_ENVIRONMENT", "NETLIFY"];
let warned = false;

function proxyHops(): number {
    const raw = process.env.TRUSTED_PROXY_HOPS?.trim();
    if (raw)
        return Math.max(0, Math.floor(Number(raw) || 0));
    return PLATFORM_VARS.some((name) => process.env[name]) ? 1 : 0;
}

function warnUnknownAddress() {
    if (warned || process.env.NODE_ENV !== "production")
        return;
    warned = true;
    console.warn("Client address unknown: set TRUST_CLOUDFLARE=1 or TRUSTED_PROXY_HOPS. Per-address limits are off.");
}

export function clientIp(headers: Headers): string | null {
    if (process.env.TRUST_CLOUDFLARE === "1") {
        const cloudflare = headers.get("cf-connecting-ip")?.trim();
        if (cloudflare)
            return cloudflare;
    }
    const hops = proxyHops();
    if (hops >= 1) {
        const forwarded = (headers.get("x-forwarded-for") ?? "")
            .split(",")
            .map((part) => part.trim())
            .filter(Boolean);
        if (forwarded.length >= hops)
            return forwarded[forwarded.length - hops];
    }
    warnUnknownAddress();
    return null;
}

function fnv1a(input: string, seed: number): string {
    let hash = seed >>> 0;
    for (let i = 0; i < input.length; i++) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash.toString(16).padStart(8, "0");
}

export function fingerprint(headers: Headers): string {
    const raw = `${headers.get("user-agent") ?? ""}|${headers.get("accept-language") ?? ""}`;
    return [2166136261, 3339675911, 1013904223, 2654435761].map((seed) => fnv1a(raw, seed)).join("");
}
