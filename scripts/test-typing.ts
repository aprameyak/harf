import { VOCABULARY } from "../src/lib/vocabulary";
import { LONG_VOWEL_HINT, validateAnswer } from "../src/lib/transliteration/engine";

let failures = 0;

function check(ok: boolean, message: string) {
    if (!ok) {
        failures += 1;
        console.error(`FAIL ${message}`);
    }
}

const keepLength = (value: string) => value.replace(/ii/g, "ee").replace(/uu/g, "oo");
const diphthongs = (value: string) => value.replace(/ay/g, "ai").replace(/aw/g, "au");
const shorten = (value: string) => value.replace(/aa/g, "a").replace(/ii/g, "i").replace(/uu/g, "u");

let spellings = 0;
let shortened = 0;
for (const entry of VOCABULARY) {
    const accepted = [entry.latin, ...entry.alts];
    for (const spelling of accepted) {
        spellings += 1;
        check(validateAnswer(entry.arabic, spelling, accepted).correct, `${entry.id}: rejects its own spelling "${spelling}"`);
    }
    for (const alternate of [keepLength(entry.latin), diphthongs(entry.latin), diphthongs(keepLength(entry.latin))]) {
        if (alternate !== entry.latin)
            check(validateAnswer(entry.arabic, alternate, accepted).correct, `${entry.id}: rejects the length-preserving spelling "${alternate}"`);
    }
    const short = shorten(entry.latin);
    if (short !== entry.latin) {
        shortened += 1;
        const result = validateAnswer(entry.arabic, short, accepted);
        check(!result.correct, `${entry.id}: accepts the shortened spelling "${short}"`);
        check(result.hint === LONG_VOWEL_HINT, `${entry.id}: no long vowel hint for "${short}"`);
    }
}

const markedSlips: [string, string][] = [
    ["ʿasiir", "ʿasir"],
    ["taʿaam", "taʿam"],
    ["maʿa assalaamati", "maʿa assalamati"],
    ["ilaa alliqaaʾi", "ila alliqaʾi"],
    ["alarbiʿaa", "alarbiʿa"],
    ["aththulaathaa", "aththulatha"],
    ["qaraʾa alkitaaba", "qaraʾa alkitaba"],
];
for (const [latin, typed] of markedSlips) {
    const found = VOCABULARY.find((item) => item.latin === latin || item.alts.includes(latin));
    if (!found) {
        console.warn(`skipped ${latin}: not in the vocabulary`);
        continue;
    }
    const result = validateAnswer(found.arabic, typed, [found.latin, ...found.alts]);
    check(!result.correct && result.hint === LONG_VOWEL_HINT, `${found.id}: "${typed}" gets the long vowel hint`);
}
for (const id of ["arbaa", "sabaa", "tisaa"]) {
    const found = VOCABULARY.find((item) => item.alts.includes(id));
    if (!found)
        continue;
    const typed = id.replace(/aa$/, "a");
    const result = validateAnswer(found.arabic, typed, [found.latin, ...found.alts]);
    check(!result.hint, `${found.id}: no long vowel hint for "${typed}", whose long vowel only comes from a dropped ʿ`);
}
const kitaab = VOCABULARY.find((entry) => entry.id === "kitaab")!;
const kitaabAccepted = [kitaab.latin, ...kitaab.alts];
check(!validateAnswer(kitaab.arabic, "keetab", kitaabAccepted).correct, "keetab is not kitaab");
check(!validateAnswer(kitaab.arabic, "keetaab", kitaabAccepted).correct, "keetaab writes a long i and is not kitaab");
check(validateAnswer(kitaab.arabic, "kitab", kitaabAccepted).hint === LONG_VOWEL_HINT, "kitab gets the hint");
const marhaban = VOCABULARY.find((entry) => entry.id === "marhaban")!;
const marhabanResult = validateAnswer(marhaban.arabic, "marhaba", [marhaban.latin, ...marhaban.alts]);
check(!marhabanResult.correct && !marhabanResult.hint, "marhaba is wrong and has no length hint");

if (failures > 0) {
    console.error(`${failures} typing check(s) failed`);
    process.exit(1);
}
console.log(`Typing checks passed: ${spellings} spellings, ${shortened} shortened forms rejected with a hint.`);
