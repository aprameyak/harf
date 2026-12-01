import { PrismaClient } from "@prisma/client";
import { LETTERS, acceptedSounds, conceptDisplayTitle, letterDisplayName, reviewLabel, sameAnswer } from "../src/lib/transliteration/engine";
import { pickDistractors } from "../src/lib/review";

const prisma = new PrismaClient();
let failures = 0;

function check(condition: boolean, message: string) {
    if (!condition) {
        failures += 1;
        console.error(`FAIL ${message}`);
    }
}

async function main() {
    const concepts = await prisma.concept.findMany({
        select: { key: true, kind: true, arabic: true, latin: true },
    });
    const playable = concepts.filter((c) => c.arabic && c.latin);
    const pool = playable.flatMap((c) => (c.latin ? [{ latin: c.latin, kind: c.kind }] : []));
    check(playable.length > 100, `expected many playable concepts, got ${playable.length}`);
    for (const letter of LETTERS) {
        check(!/[āḥṣḍṭẓ]/.test(reviewLabel(letter.latin)), `${letter.name}: label ${reviewLabel(letter.latin)} shows dotted romanization`);
        check(!/_|emphatic|light/.test(letterDisplayName(letter.name)), `${letter.name}: display name ${letterDisplayName(letter.name)} shows an internal name`);
    }
    for (const concept of concepts.filter((c) => c.key.startsWith("letter:"))) {
        const title = conceptDisplayTitle(concept.key.replace("letter:", "").replace(/:(.*)$/, " ($1)"));
        check(!/_|emphatic|light/.test(title), `${concept.key}: title ${title} shows an internal name`);
    }
    for (const concept of playable) {
        const latin = concept.latin as string;
        check(sameAnswer(latin, latin), `${concept.key}: own answer ${JSON.stringify(latin)} not accepted`);
        check(!sameAnswer(latin, ""), `${concept.key}: empty answer accepted`);
        check(!sameAnswer(latin, "zzzz"), `${concept.key}: wrong answer accepted`);
        const accepted = acceptedSounds(concept.arabic, latin);
        const distractors = pickDistractors(latin, concept.kind, pool, accepted);
        check(distractors.length === 3, `${concept.key}: ${distractors.length} distractors`);
        check(new Set(distractors).size === distractors.length, `${concept.key}: duplicate distractors`);
        for (const distractor of distractors) {
            check(!sameAnswer(latin, distractor), `${concept.key}: distractor ${JSON.stringify(distractor)} grades correct`);
            check(distractor.trim() !== "", `${concept.key}: empty distractor`);
            for (const value of accepted)
                check(!sameAnswer(value, distractor), `${concept.key}: distractor ${JSON.stringify(distractor)} matches accepted ${JSON.stringify(value)}`);
        }
        const label = reviewLabel(latin);
        check(!/[ṣḍṭẓḥāīū]/.test(label), `${concept.key}: label ${JSON.stringify(label)} shows romanization no lesson teaches`);
        check(sameAnswer(label, label) && sameAnswer(latin, latin), `${concept.key}: label does not match itself`);
        for (let draw = 0; draw < 25; draw++) {
            const options = pickDistractors(latin, concept.kind, pool, accepted);
            check(options.every((option) => !/[ṣḍṭẓḥāīū]/.test(option)), `${concept.key}: distractor shows untaught romanization`);
            const shown = [label, ...options];
            check(new Set(shown.map((option) => option.trim().toLowerCase())).size === 4, `${concept.key}: draw ${draw} shows the same option twice`);
            for (let a = 0; a < shown.length; a++) {
                for (let b = a + 1; b < shown.length; b++)
                    check(!sameAnswer(shown[a], shown[b]), `${concept.key}: draw ${draw} options ${JSON.stringify(shown[a])} and ${JSON.stringify(shown[b])} are the same to the screen`);
            }
            check(options.every((option) => !sameAnswer(label, option)), `${concept.key}: draw ${draw} screen would mark a distractor correct`);
            for (const distractor of options) {
                for (const value of accepted)
                    check(!sameAnswer(value, distractor), `${concept.key}: draw ${draw} distractor ${JSON.stringify(distractor)} matches accepted ${JSON.stringify(value)}`);
            }
        }
    }
    const emptyLatin = concepts.filter((c) => c.latin === "");
    console.log(`${playable.length} playable concepts, ${emptyLatin.length} with empty latin skipped`);
    check(sameAnswer("ʿ", "ʿ"), "ayn does not grade against itself");
    check(!sameAnswer("ʿ", "ʾ"), "ayn grades correct for hamza");
    check(!sameAnswer("", ""), "two empty answers match");
}

main()
    .catch((error) => {
        console.error(error);
        failures += 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
        if (failures > 0) {
            console.error(`${failures} failures`);
            process.exit(1);
        }
        console.log("review grading ok");
    });
