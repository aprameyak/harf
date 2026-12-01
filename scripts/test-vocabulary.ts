import { VOCABULARY, TOPICS, areSimilar } from "../src/lib/vocabulary";
import { LETTERS, longVowelCount, normalizeAnswer, transliterate, validateAnswer } from "../src/lib/transliteration/engine";
import { UNITS } from "../prisma/curriculum";
import { buildCourse } from "../prisma/everyday";
import { nextMasteryUpdate } from "../src/lib/mastery";
function fail(message: string): never {
    throw new Error(message);
}
const topicIds = new Set(TOPICS.map((t) => t.id));
function requireUnique(label: string, key: (entry: (typeof VOCABULARY)[number]) => string) {
    const seen = new Map<string, string>();
    for (const entry of VOCABULARY) {
        const value = key(entry);
        const previous = seen.get(value);
        if (previous)
            fail(`duplicate ${label} "${value}": ${previous}, ${entry.id}`);
        seen.set(value, entry.id);
    }
}
requireUnique("id", (e) => e.id);
requireUnique("arabic", (e) => e.arabic);
requireUnique("meaning", (e) => normalizeAnswer(e.meaning));
for (const entry of VOCABULARY) {
    if (!topicIds.has(entry.topic))
        fail(`unknown topic on ${entry.id}`);
    if (entry.meaning.includes("="))
        fail(`meaning of ${entry.id} contains =`);
    const accepted = [entry.latin, ...entry.alts].map(normalizeAnswer);
    const engine = normalizeAnswer(transliterate(entry.arabic));
    if (!accepted.includes(engine))
        fail(`${entry.id}: engine says "${engine}", entry says "${entry.latin}"`);
}
const collapseVowels = (value: string) => value.replace(/aa/g, "a").replace(/ii/g, "i").replace(/uu/g, "u");
for (const entry of VOCABULARY) {
    const accepted = [entry.latin, ...entry.alts];
    const collapsedLatin = collapseVowels(entry.latin);
    if (collapsedLatin !== entry.latin) {
        if (accepted.some((answer) => normalizeAnswer(answer) === normalizeAnswer(collapsedLatin)))
            fail(`${entry.id}: accepts the collapsed short-vowel spelling "${collapsedLatin}"`);
        if (validateAnswer(entry.arabic, collapsedLatin, accepted).correct)
            fail(`${entry.id}: typing "${collapsedLatin}" is accepted`);
    }
    for (const alt of entry.alts) {
        if (longVowelCount(alt) < longVowelCount(entry.latin))
            fail(`${entry.id}: accepts "${alt}", which writes fewer long vowels than "${entry.latin}"`);
    }
    if (/\bhadhaa\b|\bhadhihi\b/.test(entry.latin)) {
        const long = entry.latin.replace(/\bhadhaa\b/g, "haadhaa").replace(/\bhadhihi\b/g, "haadhihi");
        if (!accepted.includes(long))
            fail(`${entry.id}: does not accept "${long}"`);
    }
    if (entry.latin.includes("ʿ") && !accepted.includes(entry.latin.replaceAll("ʿ", "3")))
        fail(`${entry.id}: does not accept the 3 spelling`);
}
const unassimilated = /^al-?(?:th|dh|sh|t|d|r|z|s|n)/;
const latinOnly = /^[a-zʾʿ' -]+$/i;
function requireAssimilated(where: string, answers: string[]) {
    for (const answer of answers.filter((a) => latinOnly.test(a))) {
        for (const word of answer.toLowerCase().split(/\s+/)) {
            if (unassimilated.test(word))
                fail(`${where}: "${answer}" keeps the l before a sun letter`);
        }
    }
}
for (const entry of VOCABULARY) {
    requireAssimilated(entry.id, [entry.latin, ...entry.alts]);
}
for (const unit of UNITS) {
    for (const lesson of unit.lessons) {
        for (const ex of lesson.exercises) {
            if (ex.type === "type_transliteration" || ex.type === "arabic_to_latin_mc" || ex.type === "build_transliteration") {
                requireAssimilated(`${unit.slug}/${lesson.slug}`, ex.correctAnswers);
            }
            if ((ex.type === "type_transliteration" || ex.type === "build_transliteration") && ex.promptArabic) {
                const where = `${unit.slug}/${lesson.slug}`;
                for (const answer of ex.correctAnswers) {
                    if (!validateAnswer(ex.promptArabic, answer, ex.correctAnswers).correct)
                        fail(`${where}: rejects ${answer} for ${ex.promptArabic}`);
                }
                const engine = transliterate(ex.promptArabic);
                const reference = longVowelCount(ex.correctAnswers[0]);
                for (const answer of ex.correctAnswers) {
                    if (longVowelCount(answer) < reference)
                        fail(`${where}: accepts "${answer}", which writes fewer long vowels than "${ex.correctAnswers[0]}"`);
                }
                const listed = ex.correctAnswers.map(normalizeAnswer);
                if (!listed.includes(normalizeAnswer(engine)) && validateAnswer(ex.promptArabic, engine, ex.correctAnswers).correct)
                    fail(`${where}: accepts the consonant skeleton "${engine}" for ${ex.promptArabic}`);
            }
        }
    }
}
const glyphToLetter = new Map<string, string>();
for (const letter of LETTERS) {
    for (const form of [letter.isolated, letter.initial, letter.medial, letter.final])
        glyphToLetter.set(form.replace(/ـ/g, ""), letter.name);
}
for (const [glyph, name] of [["أ", "alif"], ["إ", "alif"], ["آ", "alif"], ["ؤ", "waw"], ["ئ", "ya"], ["ى", "alif_maqsurah"], ["ء", "hamza"]])
    glyphToLetter.set(glyph, name);
const scriptLessons = buildCourse(UNITS).filter((unit) => UNITS.includes(unit)).flatMap((unit) => unit.lessons.map((lesson) => ({ where: `${unit.slug}/${lesson.slug}`, lesson })));
const taughtAt = new Map<string, number>();
scriptLessons.forEach(({ lesson }, index) => {
    for (const ex of lesson.exercises) {
        for (const key of ex.conceptKeys) {
            const match = /^letter:([a-z_]+)$/.exec(key);
            if (match && !taughtAt.has(match[1]))
                taughtAt.set(match[1], index);
        }
    }
});
scriptLessons.forEach(({ where, lesson }, index) => {
    for (const ex of lesson.exercises) {
        const arabic = [ex.promptArabic, ...(ex.options ?? []), ...(ex.tokens ?? []), ...ex.correctAnswers, ...(ex.distractors ?? [])]
            .filter((text): text is string => typeof text === "string" && /[\u0600-\u06FF]/.test(text))
            .join("");
        for (const char of arabic) {
            const name = glyphToLetter.get(char);
            if (name && (taughtAt.get(name) ?? Infinity) > index)
                fail(`${where}: uses ${char} before it is taught`);
        }
    }
});
const letterRefs = new Map<string, number>();
for (const { lesson } of scriptLessons) {
    for (const ex of lesson.exercises) {
        for (const key of new Set(ex.conceptKeys)) {
            const match = /^letter:([a-z_]+)$/.exec(key);
            if (match)
                letterRefs.set(match[1], (letterRefs.get(match[1]) ?? 0) + 1);
        }
    }
}
let masteredByLessons = 0;
for (const letter of LETTERS) {
    let state = { mastery: 0, easeFactor: 2.5, intervalDays: 0, streak: 0 };
    for (let i = 0; i < (letterRefs.get(letter.name) ?? 0); i++)
        state = nextMasteryUpdate({ ...state, correct: true });
    if (state.mastery >= 0.8)
        masteredByLessons += 1;
}
if (masteredByLessons < 28)
    fail(`only ${masteredByLessons} letters can reach mastery from lessons, alphabet_master needs 28`);
const idByMeaning = new Map(VOCABULARY.map((e) => [e.meaning, e.id]));
const idByArabic = new Map(VOCABULARY.map((e) => [e.arabic, e.id]));
function requireDistinct(where: string, ids: (string | undefined)[]) {
    const known = ids.filter((id): id is string => id !== undefined);
    for (let i = 0; i < known.length; i++) {
        for (let j = i + 1; j < known.length; j++) {
            if (areSimilar(known[i], known[j]))
                fail(`${where}: ${known[i]} and ${known[j]} are too close to share a question`);
        }
    }
}
function requireAnswerApart(where: string, answer: string | undefined, others: (string | undefined)[]) {
    if (answer === undefined)
        return;
    for (const other of others) {
        if (other !== undefined && areSimilar(answer, other))
            fail(`${where}: ${answer} and ${other} are too close to share a question`);
    }
}
const course = buildCourse(UNITS);
const everyday = course.filter((unit) => !UNITS.includes(unit));
let exerciseCount = 0;
for (const unit of everyday) {
    for (const lesson of unit.lessons) {
        const where = `${unit.slug}/${lesson.slug}`;
        if (lesson.exercises.length === 0)
            fail(`${where}: no exercises`);
        for (const ex of lesson.exercises) {
            exerciseCount += 1;
            if (ex.type === "arabic_to_latin_mc") {
                const choices = [ex.correctAnswers[0], ...(ex.distractors ?? [])].map(normalizeAnswer);
                if (choices.length !== 4 || new Set(choices).size !== 4)
                    fail(`${where}: bad choices for ${ex.promptArabic}`);
                const accepted = ex.correctAnswers.slice(1).map(normalizeAnswer);
                if ((ex.distractors ?? []).some((d) => accepted.includes(normalizeAnswer(d))))
                    fail(`${where}: distractor matches an accepted answer for ${ex.promptArabic}`);
                requireAnswerApart(where, idByMeaning.get(ex.correctAnswers[0]), (ex.distractors ?? []).map((m) => idByMeaning.get(m)));
            }
            else if (ex.type === "latin_to_arabic_mc") {
                const options = ex.options ?? [];
                if (options.length !== 4 || new Set(options).size !== 4 || !options.includes(ex.correctAnswers[0]))
                    fail(`${where}: bad options for ${ex.promptLatin}`);
                requireAnswerApart(where, idByArabic.get(ex.correctAnswers[0]), options.filter((o) => o !== ex.correctAnswers[0]).map((o) => idByArabic.get(o)));
            }
            else if (ex.type === "matching") {
                const pairs = ex.correctAnswers.map((a) => a.split("="));
                if (pairs.length < 3 || pairs.some((pair) => pair.length !== 2))
                    fail(`${where}: bad matching pairs`);
                if (new Set(pairs.map((pair) => pair[1])).size !== pairs.length)
                    fail(`${where}: duplicate matching meaning`);
                requireDistinct(where, pairs.map((pair) => idByArabic.get(pair[0])));
                const sides = new Set([...(ex.options ?? []), ...(ex.tokens ?? [])]);
                if (sides.size !== pairs.length * 2)
                    fail(`${where}: matching sides overlap`);
            }
            else if (ex.type === "type_transliteration") {
                for (const answer of ex.correctAnswers) {
                    if (!validateAnswer(ex.promptArabic, answer, ex.correctAnswers).correct)
                        fail(`${where}: rejects ${answer}`);
                }
            }
            else if (ex.type !== "intro") {
                fail(`${where}: unexpected type ${ex.type}`);
            }
        }
    }
}
const inLessons = new Set(everyday.flatMap((unit) => unit.lessons.flatMap((lesson) => lesson.exercises.map((ex) => ex.promptArabic))));
const uncovered = VOCABULARY.filter((e) => !inLessons.has(e.arabic)).length;
const words = VOCABULARY.filter((e) => e.kind === "word").length;
const phrases = VOCABULARY.length - words;
console.log(`Vocabulary checks passed: ${words} words, ${phrases} phrases, ${everyday.length} units, ${everyday.reduce((n, u) => n + u.lessons.length, 0)} lessons, ${exerciseCount} exercises, ${uncovered} entries practice-only.`);
