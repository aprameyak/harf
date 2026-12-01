import { CLIENT_ID_COOKIE } from "@/lib/client-id";

export { CLIENT_ID_COOKIE };
type Entry = { times: number[]; windowMs: number; limit: number };
export type Reservation = { slots: { key: string; at: number }[] };

export const MAX_KEYS = 50000;
const MAX_KEY_LENGTH = 300;
const MAX_FAILURES_KEPT = 50;
const PRUNE_INTERVAL_MS = 60_000;
const EVICT_BATCH = 1000;
const globalState = globalThis as unknown as { __harfLimiter?: Map<string, Entry>; __harfInflight?: Map<string, number> };
const buckets: Map<string, Entry> = (globalState.__harfLimiter ??= new Map<string, Entry>());
const inflight: Map<string, number> = (globalState.__harfInflight ??= new Map<string, number>());
let lastPrune = 0;

function cap(key: string): string {
    return key.length > MAX_KEY_LENGTH ? key.slice(0, MAX_KEY_LENGTH) : key;
}

function recent(key: string, windowMs: number, now: number): number[] {
    return (buckets.get(key)?.times ?? []).filter((t) => now - t < windowMs);
}

function locked(entry: Entry, now: number): boolean {
    let count = 0;
    for (const t of entry.times) {
        if (now - t < entry.windowMs)
            count++;
    }
    return count >= entry.limit;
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

function makeRoom(now: number) {
    if (buckets.size < MAX_KEYS)
        return;
    let removed = 0;
    for (const [key, entry] of buckets) {
        if (!locked(entry, now)) {
            buckets.delete(key);
            if (++removed >= EVICT_BATCH)
                return;
        }
    }
    if (removed > 0)
        return;
    for (const key of buckets.keys()) {
        buckets.delete(key);
        if (++removed >= EVICT_BATCH)
            return;
    }
}

function store(key: string, times: number[], windowMs: number, limit: number, now: number) {
    if (!buckets.has(key))
        makeRoom(now);
    buckets.delete(key);
    buckets.set(key, { times, windowMs, limit });
}

export function allow(rawKey: string, limit: number, windowMs: number): boolean {
    const key = cap(rawKey);
    const now = Date.now();
    prune(now);
    const times = recent(key, windowMs, now);
    if (times.length >= limit) {
        store(key, times, windowMs, limit, now);
        return false;
    }
    times.push(now);
    store(key, times, windowMs, limit, now);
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
        store(spec.key, times, spec.windowMs, spec.limit, now);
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

export function failureCount(rawKey: string, windowMs: number): number {
    return recent(cap(rawKey), windowMs, Date.now()).length;
}

export function recordFailure(rawKey: string, windowMs: number) {
    const key = cap(rawKey);
    const now = Date.now();
    prune(now);
    const times = recent(key, windowMs, now);
    times.push(now);
    store(key, times.slice(-MAX_FAILURES_KEPT), windowMs, Number.POSITIVE_INFINITY, now);
}

type Waiter = { resolve: (others: number | null) => void; timer: ReturnType<typeof setTimeout> };
const waiting: Map<string, Waiter[]> = ((globalState as unknown as { __harfWaiting?: Map<string, Waiter[]> }).__harfWaiting ??= new Map<string, Waiter[]>());

export function beginAttempt(rawKey: string, maxParallel: number, maxQueue = 20, maxWaitMs = 3000): Promise<number | null> {
    const key = cap(rawKey);
    const running = inflight.get(key) ?? 0;
    if (running < maxParallel) {
        inflight.set(key, running + 1);
        return Promise.resolve(running);
    }
    const queue = waiting.get(key) ?? [];
    if (queue.length >= maxQueue)
        return Promise.resolve(null);
    return new Promise((resolve) => {
        const waiter: Waiter = {
            resolve,
            timer: setTimeout(() => {
                const list = waiting.get(key);
                if (list) {
                    const index = list.indexOf(waiter);
                    if (index >= 0)
                        list.splice(index, 1);
                    if (list.length === 0)
                        waiting.delete(key);
                }
                resolve(null);
            }, maxWaitMs),
        };
        queue.push(waiter);
        waiting.set(key, queue);
    });
}

export function endAttempt(rawKey: string) {
    const key = cap(rawKey);
    const queue = waiting.get(key);
    const next = queue?.shift();
    if (queue && queue.length === 0)
        waiting.delete(key);
    if (next) {
        clearTimeout(next.timer);
        next.resolve(Math.max(0, (inflight.get(key) ?? 1) - 1));
        return;
    }
    const running = (inflight.get(key) ?? 0) - 1;
    if (running <= 0)
        inflight.delete(key);
    else
        inflight.set(key, running);
}

export function clearFailures(rawKey: string) {
    buckets.delete(cap(rawKey));
}

export function failureDelayMs(failures: number): number {
    return failures <= 5 ? 0 : Math.min(3000, (failures - 5) * 250);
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

export function cookieId(headers: Headers): string | null {
    const raw = headers.get("cookie") ?? "";
    for (const part of raw.split(";")) {
        const [name, ...rest] = part.trim().split("=");
        if (name === CLIENT_ID_COOKIE) {
            const value = rest.join("=");
            return /^[0-9a-f-]{36}$/.test(value) ? value : null;
        }
    }
    return null;
}

export function sourceKey(headers: Headers): { key: string; known: boolean } {
    const ip = clientIp(headers);
    if (ip)
        return { key: `ip:${ip}`, known: true };
    const id = cookieId(headers);
    if (id)
        return { key: `cid:${id}`, known: false };
    return { key: `fp:${fingerprint(headers)}`, known: false };
}
