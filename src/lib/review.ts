import { normalizeAnswer, reviewLabel, sameAnswer } from "@/lib/transliteration/engine";
const FALLBACK_SOUNDS = ["b", "t", "m", "n", "k", "l", "s", "sh", "th"];
export function pickDistractors(answer: string, kind: string, pool: { latin: string; kind: string }[], accepted: string[] = []): string[] {
    const blocked = [answer, ...accepted];
    const taken = (sound: string) => blocked.some((value) => sameAnswer(value, sound) || normalizeAnswer(value) === normalizeAnswer(sound));
    const seen = new Set<string>();
    const ranked = pool
        .filter((item) => !taken(item.latin))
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
        if (!taken(sound) && !chosen.includes(sound))
            chosen.push(sound);
    }
    return chosen.map(reviewLabel);
}
