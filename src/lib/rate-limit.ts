const buckets = new Map<string, number[]>();

export function allow(key: string, limit: number, windowMs: number): boolean {
    const now = Date.now();
    const recent = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= limit) {
        buckets.set(key, recent);
        return false;
    }
    recent.push(now);
    buckets.set(key, recent);
    if (buckets.size > 5000) {
        for (const [k, times] of buckets) {
            if (times.every((t) => now - t >= windowMs))
                buckets.delete(k);
        }
    }
    return true;
}

export function clientIp(headers: Headers): string {
    const forwarded = headers.get("x-forwarded-for");
    return forwarded?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}
