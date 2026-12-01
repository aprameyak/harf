const unsafe = /[\u0000-\u001f\u007f\\]/;
const protocolRelative = /^\/[\/\\]/;

function decodeFully(value: string): string | null {
    let current = value;
    for (let i = 0; i < 5; i += 1) {
        let next: string;
        try {
            next = decodeURIComponent(current);
        }
        catch {
            return null;
        }
        if (next === current)
            return current;
        current = next;
    }
    return null;
}

function acceptable(candidate: string): boolean {
    return candidate.startsWith("/") && !protocolRelative.test(candidate) && !unsafe.test(candidate);
}

export function safeCallback(value: string | null, origin: string, fallback = "/learn"): string {
    if (!value)
        return fallback;
    const decoded = decodeFully(value);
    if (decoded === null)
        return fallback;
    if (!acceptable(value) || !acceptable(decoded))
        return fallback;
    try {
        const base = new URL(origin).origin;
        const parsed = new URL(value, base);
        if (parsed.origin !== base)
            return fallback;
        const out = `${parsed.pathname}${parsed.search}${parsed.hash}`;
        const finalDecoded = decodeFully(out);
        if (finalDecoded === null || !acceptable(out) || !acceptable(finalDecoded))
            return fallback;
        if (new URL(out, base).origin !== base)
            return fallback;
        const reparsed = new URL(finalDecoded, base);
        if (reparsed.origin !== base || protocolRelative.test(`${reparsed.pathname}${reparsed.search}`))
            return fallback;
        return out;
    }
    catch {
        return fallback;
    }
}
