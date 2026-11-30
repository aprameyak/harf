import { VOCABULARY, TOPICS } from "../src/lib/vocabulary";
import { normalizeAnswer, transliterate, validateAnswer } from "../src/lib/transliteration/engine";
import { UNITS } from "../prisma/curriculum";
import { buildCourse } from "../prisma/everyday";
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
            }
            else if (ex.type === "latin_to_arabic_mc") {
                const options = ex.options ?? [];
                if (options.length !== 4 || new Set(options).size !== 4 || !options.includes(ex.correctAnswers[0]))
                    fail(`${where}: bad options for ${ex.promptLatin}`);
            }
            else if (ex.type === "matching") {
                const pairs = ex.correctAnswers.map((a) => a.split("="));
                if (pairs.length < 3 || pairs.some((pair) => pair.length !== 2))
                    fail(`${where}: bad matching pairs`);
                if (new Set(pairs.map((pair) => pair[1])).size !== pairs.length)
                    fail(`${where}: duplicate matching meaning`);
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
