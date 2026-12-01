import { MAX_KEYS, allow, beginAttempt, clearFailures, endAttempt, clientIp, cookieId, failureCount, failureDelayMs, fingerprint, recordFailure, release, reserve, sourceKey } from "../src/lib/rate-limit";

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
for (let i = 0; i < 10; i++)
    allow("fill:locked", 5, 60_000);
check(!allow("fill:locked", 5, 60_000), "the locked key is locked");
check(allow("fill:new-key", 5, 60_000), "a new key is accepted when the table is full");
check(reserve([{ key: "fill:another-new-key", limit: 5, windowMs: 60_000 }]) !== null, "a new reservation is accepted when the table is full");
for (let i = 0; i < 3 * MAX_KEYS; i++)
    allow(`flood:${i}`, 5, 60_000);
check(!allow("fill:locked", 5, 60_000), "an existing lockout survives a flood of new keys");
const spec = (email: string) => [{ key: `login:${email}`, limit: 2, windowMs: 60_000 }];
check(reserve(spec("victim")) !== null && reserve(spec("victim")) !== null, "two login slots for the victim");
for (let i = 0; i < 2 * MAX_KEYS; i++)
    reserve(spec(`random-${i}`));
check(reserve(spec("victim")) === null, "the victim lockout for an exhausted key is not wiped by random keys");
check(reserve(spec("someone-else")) !== null, "other users can still reserve a login slot");
clock += 2 * 60_000;
check(allow("fill:new-key", 5, 60_000), "keys are accepted after entries expire");
Date.now = realNow;

clearFailures("login:fail:a@example.com");
check(failureDelayMs(0) === 0 && failureDelayMs(5) === 0, "no delay for the first five failures");
check(failureDelayMs(8) === 750 && failureDelayMs(500) === 3000, "the delay grows and is capped");
for (let i = 0; i < 40; i++)
    recordFailure("login:fail:a@example.com", 60_000);
check(failureCount("login:fail:a@example.com", 60_000) === 40, "failures are counted");
check(failureCount("login:fail:b@example.com", 60_000) === 0, "failures are counted per key");
clearFailures("login:fail:a@example.com");
check(failureCount("login:fail:a@example.com", 60_000) === 0, "a success clears the failures");

const withCookie = headersOf({ "user-agent": "same", "accept-language": "en", cookie: "x=1; harf_cid=123e4567-e89b-12d3-a456-426614174000; y=2" });
const otherCookie = headersOf({ "user-agent": "same", "accept-language": "en", cookie: "harf_cid=123e4567-e89b-12d3-a456-426614174111" });
const noCookie = headersOf({ "user-agent": "same", "accept-language": "en" });
const badCookie = headersOf({ "user-agent": "same", "accept-language": "en", cookie: "harf_cid=not-an-id" });
withEnv({}, () => {
    check(cookieId(withCookie) === "123e4567-e89b-12d3-a456-426614174000", "the client id is read from the cookie");
    check(cookieId(badCookie) === null, "a malformed client id is ignored");
    check(sourceKey(withCookie).key !== sourceKey(otherCookie).key, "two browsers with the same user agent get separate keys");
    check(sourceKey(noCookie).key.startsWith("fp:") && sourceKey(badCookie).key === sourceKey(noCookie).key, "no valid cookie falls back to the fingerprint");
    check(!sourceKey(withCookie).known, "a cookie source is not an address");
    let used = 0;
    for (let i = 0; i < 12; i++) {
        if (allow(`register:${sourceKey(noCookie).key}`, 10, 60 * 60_000))
            used++;
    }
    check(used === 10, "the shared fingerprint bucket fills up");
    check(allow(`register:${sourceKey(withCookie).key}`, 10, 60 * 60_000), "a browser with a client id is not blocked by an exhausted fingerprint bucket");
});
withEnv({ VERCEL: "1" }, () => {
    const source = sourceKey(headersOf({ "x-forwarded-for": "1.1.1.1, 2.2.2.2", cookie: "harf_cid=123e4567-e89b-12d3-a456-426614174000" }));
    check(source.known && source.key === "ip:2.2.2.2", "a known address wins over the cookie");
});

async function queueChecks() {
    const parallel = "login:fail:parallel@example.com";
    const started = await Promise.all([0, 1, 2, 3, 4].map(() => beginAttempt(parallel, 5, 20, 200)));
    check(started.every((value, index) => value === index), "the first five parallel attempts see how many others are running");
    const waiters = Array.from({ length: 3 }, () => beginAttempt(parallel, 5, 20, 2000));
    endAttempt(parallel);
    const first = await waiters[0];
    check(first === 4, "a finished attempt hands its slot to the oldest waiter, counting only the others");
    for (let i = 0; i < 2; i++)
        endAttempt(parallel);
    await Promise.all(waiters.slice(1));
    for (let i = 0; i < 10; i++)
        endAttempt(parallel);
    check((await beginAttempt(parallel, 5)) === 0, "all slots are free after every attempt ends");
    endAttempt(parallel);

    const held = "login:fail:held@example.com";
    await Promise.all([0, 1, 2, 3, 4].map(() => beginAttempt(held, 5, 20, 3000)));
    const startedAt = Date.now();
    const owner = beginAttempt(held, 5, 20, 3000);
    setTimeout(() => endAttempt(held), 300);
    const slot = await owner;
    const waited = Date.now() - startedAt;
    check(slot !== null && waited < 1000, "the owner waits for a held slot and then gets it");
    for (let i = 0; i < 6; i++)
        endAttempt(held);

    const crowd = "login:fail:crowd@example.com";
    await Promise.all([0, 1, 2, 3, 4].map(() => beginAttempt(crowd, 5, 20, 150)));
    const results = await Promise.all(Array.from({ length: 30 }, () => beginAttempt(crowd, 5, 20, 150)));
    check(results.filter((value) => value === null).length === 30, "a queue that never frees times out and refuses the excess");
    const overflow = await Promise.all(Array.from({ length: 25 }, () => beginAttempt(crowd, 5, 20, 150)));
    check(overflow.filter((value) => value === null).length === 25, "attempts beyond the queue limit are refused immediately");
    for (let i = 0; i < 5; i++)
        endAttempt(crowd);
    check((await beginAttempt(crowd, 5)) === 0, "timed out waiters leave nothing behind");
    endAttempt(crowd);

    check(failureDelayMs(5 + 4) > 0 && failureDelayMs(5 + 4) <= 3000, "running attempts add to the delay");
    const noisy = "login:fail:noisy@example.com";
    for (let i = 0; i < 200; i++)
        recordFailure(noisy, 15 * 60_000);
    check(failureCount(noisy, 15 * 60_000) === 50, "the failure list stays at fifty entries");
    clearFailures(noisy);
}

queueChecks().then(() => {
    if (failures > 0) {
        console.error(`${failures} limiter check(s) failed`);
        process.exit(1);
    }
    console.log("limiter checks passed");
});
