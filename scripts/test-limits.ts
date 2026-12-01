import { MAX_KEYS, allow, clientIp, fingerprint, release, reserve } from "../src/lib/rate-limit";

let failures = 0;

function check(condition: boolean, message: string) {
    if (!condition) {
        failures += 1;
        console.error(`FAIL ${message}`);
    }
}

function headersOf(values: Record<string, string>) {
    return new Headers(values);
}

const ENV_KEYS = ["TRUST_CLOUDFLARE", "TRUSTED_PROXY_HOPS", "VERCEL", "RENDER", "FLY_APP_NAME", "RAILWAY_ENVIRONMENT", "NETLIFY"];

function withEnv(values: Record<string, string>, run: () => void) {
    const saved = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
    for (const key of ENV_KEYS)
        delete process.env[key];
    Object.assign(process.env, values);
    try {
        run();
    }
    finally {
        for (const key of ENV_KEYS) {
            if (saved[key] === undefined)
                delete process.env[key];
            else
                process.env[key] = saved[key];
        }
    }
}

const forwarded = headersOf({ "x-forwarded-for": "9.9.9.9, 1.2.3.4, 5.6.7.8", "cf-connecting-ip": "7.7.7.7" });

withEnv({}, () => {
    check(clientIp(forwarded) === null, "no env: no address is known");
});
withEnv({ VERCEL: "1" }, () => {
    check(clientIp(forwarded) === "5.6.7.8", "platform detected: right-most hop is used");
});
for (const name of ["RENDER", "FLY_APP_NAME", "RAILWAY_ENVIRONMENT", "NETLIFY"]) {
    withEnv({ [name]: "x" }, () => {
        check(clientIp(forwarded) === "5.6.7.8", `${name} detected: right-most hop is used`);
    });
}
withEnv({ VERCEL: "1", TRUSTED_PROXY_HOPS: "0" }, () => {
    check(clientIp(forwarded) === null, "explicit 0 hops overrides platform detection");
});
withEnv({ TRUSTED_PROXY_HOPS: "2" }, () => {
    check(clientIp(forwarded) === "1.2.3.4", "two hops reads the second entry from the right");
});
withEnv({ TRUSTED_PROXY_HOPS: "5" }, () => {
    check(clientIp(forwarded) === null, "more hops than entries gives no address");
});
withEnv({ TRUST_CLOUDFLARE: "1" }, () => {
    check(clientIp(forwarded) === "7.7.7.7", "cloudflare header is trusted only when enabled");
});
withEnv({ VERCEL: "1" }, () => {
    check(clientIp(headersOf({ "cf-connecting-ip": "7.7.7.7" })) === null, "cloudflare header is ignored by default");
    check(clientIp(headersOf({ "x-forwarded-for": "9.9.9.9, 5.6.7.8", "x-real-ip": "8.8.8.8" })) === "5.6.7.8", "a spoofed first entry does not change the address");
});

const a = fingerprint(headersOf({ "user-agent": "one", "accept-language": "en" }));
const b = fingerprint(headersOf({ "user-agent": "two", "accept-language": "en" }));
check(a === fingerprint(headersOf({ "user-agent": "one", "accept-language": "en" })), "fingerprint is stable");
check(a !== b, "fingerprint differs between browsers");

let passed = 0;
for (let i = 0; i < 30; i++) {
    if (allow(`guest:fp:${a}`, 20, 60_000))
        passed++;
}
check(passed === 20, `one fingerprint is limited to 20, got ${passed}`);
check(allow(`guest:fp:${b}`, 20, 60_000), "another fingerprint is not affected");
let global = 0;
for (let i = 0; i < 100; i++) {
    if (allow("guest:all:test", 3000, 60_000))
        global++;
}
check(global === 100, "the global cap does not block normal traffic");

const login = [{ key: "login:email:a@example.com", limit: 3, windowMs: 60_000 }];
const held = [reserve(login), reserve(login), reserve(login)];
check(held.every(Boolean), "three slots can be reserved");
check(reserve(login) === null, "a fourth reservation is refused");
const first = held[0];
if (first)
    release(first);
check(reserve(login) !== null, "a released slot can be reused");

const realNow = Date.now;
let clock = realNow();
Date.now = () => clock;
for (let i = 0; i < MAX_KEYS; i++)
    allow(`fill:${i}`, 5, 60_000);
check(!allow("fill:new-key", 5, 60_000), "a new key is refused while the table is full");
check(reserve([{ key: "fill:another-new-key", limit: 5, windowMs: 60_000 }]) === null, "a new reservation is refused while the table is full");
let existingBlocked = false;
for (let i = 0; i < 10; i++) {
    if (!allow("fill:1", 5, 60_000))
        existingBlocked = true;
}
check(existingBlocked, "an existing lockout is never evicted to make room");
check(!allow("fill:1", 5, 60_000), "the locked key is still locked after the table filled");
clock += 2 * 60_000;
check(allow("fill:new-key", 5, 60_000), "new keys are accepted again once entries expire");
Date.now = realNow;

if (failures > 0) {
    console.error(`${failures} limiter check(s) failed`);
    process.exit(1);
}
console.log("limiter checks passed");
