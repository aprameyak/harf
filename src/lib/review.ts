import { sameAnswer } from "@/lib/transliteration/engine";
const FALLBACK_SOUNDS = ["b", "t", "m", "n", "k", "l", "s", "sh", "th"];
export function pickDistractors(answer: string, kind: string, pool: { latin: string; kind: string }[]): string[] {
    const seen = new Set<string>();
    const ranked = pool
        .filter((item) => !sameAnswer(item.latin, answer))
        .filter((item) => {
            const key = item.latin.trim().toLowerCase();
            if (seen.has(key))
                return false;
            seen.add(key);
            return true;
        })
        .map((item) => ({
            latin: item.latin,
            score: (item.kind === kind ? 0 : 10) + Math.abs(item.latin.length - answer.length) + Math.random() * 2,
        }))
        .sort((x, y) => x.score - y.score)
        .map((item) => item.latin);
    const chosen = ranked.slice(0, 3);
    for (const sound of FALLBACK_SOUNDS) {
        if (chosen.length >= 3)
            break;
        if (!sameAnswer(sound, answer) && !chosen.includes(sound))
            chosen.push(sound);
    }
    return chosen;
}
