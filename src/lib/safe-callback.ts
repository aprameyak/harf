export function safeCallback(value: string | null, origin: string, fallback = "/learn"): string {
    if (!value)
        return fallback;
    let decoded = value;
    try {
        decoded = decodeURIComponent(value);
    }
    catch {
        return fallback;
    }
    for (const candidate of [value, decoded]) {
        if (!candidate.startsWith("/") || candidate.startsWith("//") || /[\u0000-\u001f\u007f\\]/.test(candidate))
            return fallback;
    }
    try {
        const parsed = new URL(value, origin);
        if (parsed.origin !== new URL(origin).origin)
            return fallback;
        return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    catch {
        return fallback;
    }
}
