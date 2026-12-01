import { safeCallback } from "../src/lib/safe-callback";

let failures = 0;
const origin = "https://harf.example";

function check(input: string | null, expected: string, message: string) {
    const actual = safeCallback(input, origin);
    if (actual !== expected) {
        failures += 1;
        console.error(`FAIL ${message}: ${JSON.stringify(input)} gave ${actual}, expected ${expected}`);
    }
}

check("/learn", "/learn", "plain path");
check("/lesson/abc?x=1#top", "/lesson/abc?x=1#top", "path with query and hash");
check("/progress", "/progress", "another path");
check(null, "/learn", "missing value");
check("", "/learn", "empty value");
check("//evil.com", "/learn", "protocol relative");
check("/\\evil.com", "/learn", "backslash");
check("/\t/evil.com", "/learn", "tab");
check("/\n/evil.com", "/learn", "newline");
check("/\r/evil.com", "/learn", "carriage return");
check("%2F%09%2Fevil.com", "/learn", "encoded slash tab slash");
check("/%09/evil.com", "/learn", "encoded tab after slash");
check("/%2F/evil.com", "/learn", "encoded second slash");
check("%2F%2Fevil.com", "/learn", "encoded protocol relative");
check("javascript:alert(1)", "/learn", "javascript scheme");
check("https://evil.com", "/learn", "absolute url");
check("http://harf.example/learn", "/learn", "absolute same origin url");
check("evil.com", "/learn", "bare host");
check("/%", "/learn", "broken encoding");
check("/\u0000x", "/learn", "null byte");
check("/.//evil.com", "/learn", "dot segment then double slash");
check("/..//evil.com", "/learn", "dotdot then double slash");
check("/%2e//evil.com", "/learn", "encoded dot then double slash");
check("/a/..//evil.com", "/learn", "nested dotdot then double slash");
check("/foo/%2e%2e//evil.com", "/learn", "encoded dotdot then double slash");
check("/%2e%2e/%2e%2e//evil.com", "/learn", "double encoded dotdot then double slash");
check("/.\\evil.com", "/learn", "dot then backslash");
check("/\\.//evil.com", "/learn", "backslash dot double slash");
check("/%5c/evil.com", "/learn", "encoded backslash");
check("/%252e//evil.com", "/learn", "double encoded dot");
check("/a/b/../c", "/a/c", "harmless dotdot collapses");

const probes = ["/learn", "/a/b/../c", "/lesson/abc?x=1#top", "/.//evil.com", "/..//evil.com", "/%2e//evil.com", "/a/..//evil.com", "/foo/%2e%2e//evil.com", "/%2e%2e/%2e%2e//evil.com", "/%5c/evil.com", "//evil.com", "/\\evil.com", "/%252e//evil.com", "/x/%2e%2e/%2e%2e/%2e%2e//evil.com", "/.%2f/evil.com", "/%2e%2f/evil.com"];
for (const probe of probes) {
    const result = safeCallback(probe, origin);
    const resolved = new URL(result, origin).origin;
    if (resolved !== origin) {
        failures += 1;
        console.error(`FAIL origin escape: ${JSON.stringify(probe)} gave ${result} resolving to ${resolved}`);
    }
    if (/^\/[\/\\]/.test(result)) {
        failures += 1;
        console.error(`FAIL protocol relative output: ${JSON.stringify(probe)} gave ${result}`);
    }
}

if (failures > 0) {
    console.error(`${failures} redirect check(s) failed`);
    process.exit(1);
}
console.log("redirect checks passed");
