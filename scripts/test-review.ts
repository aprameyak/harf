import { PrismaClient } from "@prisma/client";
import { acceptedSounds, sameAnswer } from "../src/lib/transliteration/engine";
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
        for (let draw = 0; draw < 25; draw++) {
            for (const distractor of pickDistractors(latin, concept.kind, pool, accepted)) {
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
