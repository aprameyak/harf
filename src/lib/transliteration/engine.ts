export type LetterMapping = {
    name: string;
    isolated: string;
    initial: string;
    medial: string;
    final: string;
    latin: string;
    alts?: string[];
    family?: string;
    note?: string;
};
export const SHORT_VOWELS: Record<string, string> = {
    "\u064E": "a",
    "\u064F": "u",
    "\u0650": "i",
};
export const TANWEEN: Record<string, string> = {
    "\u064B": "an",
    "\u064C": "un",
    "\u064D": "in",
};
export const SUKUN = "\u0652";
export const SHADDA = "\u0651";
export const TATWEEL = "\u0640";
export const LETTERS: LetterMapping[] = [
    {
        name: "alif",
        isolated: "ا",
        initial: "ا",
        medial: "ـا",
        final: "ـا",
        latin: "ā",
        alts: ["a", "aa"],
        note: "Often a long 'aa' sound; sometimes silent as a seat for hamza.",
    },
    {
        name: "ba",
        isolated: "ب",
        initial: "بـ",
        medial: "ـبـ",
        final: "ـب",
        latin: "b",
        family: "ba",
    },
    {
        name: "ta",
        isolated: "ت",
        initial: "تـ",
        medial: "ـتـ",
        final: "ـت",
        latin: "t",
        family: "ba",
    },
    {
        name: "tha",
        isolated: "ث",
        initial: "ثـ",
        medial: "ـثـ",
        final: "ـث",
        latin: "th",
        family: "ba",
        note: "Like English 'th' in think.",
    },
    {
        name: "jim",
        isolated: "ج",
        initial: "جـ",
        medial: "ـجـ",
        final: "ـج",
        latin: "j",
        family: "jim",
    },
    {
        name: "ha",
        isolated: "ح",
        initial: "حـ",
        medial: "ـحـ",
        final: "ـح",
        latin: "ḥ",
        alts: ["h", "H"],
        family: "jim",
        note: "A deeper 'h' from the throat, typed as h.",
    },
    {
        name: "kha",
        isolated: "خ",
        initial: "خـ",
        medial: "ـخـ",
        final: "ـخ",
        latin: "kh",
        family: "jim",
        note: "Like the 'ch' in Scottish loch. Notice the dot above.",
    },
    {
        name: "dal",
        isolated: "د",
        initial: "د",
        medial: "ـد",
        final: "ـد",
        latin: "d",
        family: "dal",
    },
    {
        name: "dhal",
        isolated: "ذ",
        initial: "ذ",
        medial: "ـذ",
        final: "ـذ",
        latin: "dh",
        family: "dal",
        note: "Like English 'th' in this. One dot above dal.",
    },
    {
        name: "ra",
        isolated: "ر",
        initial: "ر",
        medial: "ـر",
        final: "ـر",
        latin: "r",
        family: "ra",
    },
    {
        name: "zay",
        isolated: "ز",
        initial: "ز",
        medial: "ـز",
        final: "ـز",
        latin: "z",
        family: "ra",
    },
    {
        name: "sin",
        isolated: "س",
        initial: "سـ",
        medial: "ـسـ",
        final: "ـس",
        latin: "s",
        family: "sin",
    },
    {
        name: "shin",
        isolated: "ش",
        initial: "شـ",
        medial: "ـشـ",
        final: "ـش",
        latin: "sh",
        family: "sin",
        note: "Three dots on top. Sounds like English 'sh'.",
    },
    {
        name: "sad",
        isolated: "ص",
        initial: "صـ",
        medial: "ـصـ",
        final: "ـص",
        latin: "ṣ",
        alts: ["s", "S"],
        family: "sad",
        note: "A heavier 's', typed as s.",
    },
    {
        name: "dad",
        isolated: "ض",
        initial: "ضـ",
        medial: "ـضـ",
        final: "ـض",
        latin: "ḍ",
        alts: ["d", "D"],
        family: "sad",
        note: "A heavier 'd', typed as d. It looks like ص with a dot above.",
    },
    {
        name: "ta_emphatic",
        isolated: "ط",
        initial: "طـ",
        medial: "ـطـ",
        final: "ـط",
        latin: "ṭ",
        alts: ["t", "T"],
        family: "ta_emph",
        note: "A heavier 't', typed as t.",
    },
    {
        name: "za_emphatic",
        isolated: "ظ",
        initial: "ظـ",
        medial: "ـظـ",
        final: "ـظ",
        latin: "ẓ",
        alts: ["z", "Z", "dh"],
        family: "ta_emph",
        note: "A heavy 'dh', typed as dh. It is the partner of ذ, and many speakers say it as a heavy z. It looks like ط with a dot above.",
    },
    {
        name: "ayn",
        isolated: "ع",
        initial: "عـ",
        medial: "ـعـ",
        final: "ـع",
        latin: "ʿ",
        alts: ["'", "a", "3"],
        family: "ayn",
        note: "A deep, squeezed sound from the throat. We write it as ʿ.",
    },
    {
        name: "ghayn",
        isolated: "غ",
        initial: "غـ",
        medial: "ـغـ",
        final: "ـغ",
        latin: "gh",
        family: "ayn",
        note: "Like a soft French 'r'. It looks like ع with a dot above.",
    },
    {
        name: "fa",
        isolated: "ف",
        initial: "فـ",
        medial: "ـفـ",
        final: "ـف",
        latin: "f",
        family: "fa",
    },
    {
        name: "qaf",
        isolated: "ق",
        initial: "قـ",
        medial: "ـقـ",
        final: "ـق",
        latin: "q",
        family: "fa",
        note: "A deeper 'k' from the back of the throat. Two dots.",
    },
    {
        name: "kaf",
        isolated: "ك",
        initial: "كـ",
        medial: "ـكـ",
        final: "ـك",
        latin: "k",
    },
    {
        name: "lam",
        isolated: "ل",
        initial: "لـ",
        medial: "ـلـ",
        final: "ـل",
        latin: "l",
    },
    {
        name: "mim",
        isolated: "م",
        initial: "مـ",
        medial: "ـمـ",
        final: "ـم",
        latin: "m",
    },
    {
        name: "nun",
        isolated: "ن",
        initial: "نـ",
        medial: "ـنـ",
        final: "ـن",
        latin: "n",
    },
    {
        name: "ha_light",
        isolated: "ه",
        initial: "هـ",
        medial: "ـهـ",
        final: "ـه",
        latin: "h",
    },
    {
        name: "waw",
        isolated: "و",
        initial: "و",
        medial: "ـو",
        final: "ـو",
        latin: "w",
        alts: ["ū", "uu", "u", "o"],
        note: "Consonant 'w', or long 'uu' after a damma.",
    },
    {
        name: "ya",
        isolated: "ي",
        initial: "يـ",
        medial: "ـيـ",
        final: "ـي",
        latin: "y",
        alts: ["ī", "ii", "i", "ee"],
        note: "Consonant 'y', or long 'ii' after a kasra.",
    },
    {
        name: "taa_marbuta",
        isolated: "ة",
        initial: "ة",
        medial: "ة",
        final: "ـة",
        latin: "a",
        alts: ["ah", "at", "h"],
        note: "Usually 'a/ah' at the end of a word; 'at' when linked.",
    },
    {
        name: "alif_maqsurah",
        isolated: "ى",
        initial: "ى",
        medial: "ى",
        final: "ـى",
        latin: "ā",
        alts: ["a", "aa"],
        note: "Looks like ya without dots — usually a long 'aa' at word end.",
    },
    {
        name: "hamza",
        isolated: "ء",
        initial: "ء",
        medial: "ء",
        final: "ء",
        latin: "ʾ",
        alts: ["'", "a"],
        note: "A brief glottal stop. We write it as ʾ.",
    },
];
const byIsolated = new Map(LETTERS.map((l) => [l.isolated, l]));
const hamzaLetter = LETTERS.find((l) => l.name === "hamza") as LetterMapping;
const HAMZA_SEATS = new Set(["أ", "إ", "ؤ", "ئ"]);
const MADDA = "آ";
function fold(input: string, keepSpaces: boolean, keepMarks: boolean): string {
    const base = input
        .trim()
        .toLowerCase()
        .replace(/\s+/g, keepSpaces ? " " : "")
        .replace(/ā/g, "aa")
        .replace(/ī/g, "ii")
        .replace(/ū/g, "uu")
        .replace(/ḥ/g, "h")
        .replace(/ṣ/g, "s")
        .replace(/ḍ/g, "d")
        .replace(/ṭ/g, "t")
        .replace(/ẓ/g, "z");
    const marked = keepMarks
        ? base.replace(/ʻ/g, "ʿ").replace(/['ʼˈ’‘`]/g, "ʾ").replace(/3/g, "ʿ")
        : base.replace(/ʿ/g, "").replace(/ʾ/g, "").replace(/['ʼˈ’‘`ʻ]/g, "");
    return marked.replace(/-/g, "");
}
export function normalizeAnswer(input: string): string {
    return fold(input, false, false);
}
export type Token = {
    kind: "consonant";
    char: string;
    letter: LetterMapping;
    latin: string;
    madda?: boolean;
} | {
    kind: "vowel";
    char: string;
    latin: string;
} | {
    kind: "tanween";
    char: string;
    latin: string;
} | {
    kind: "sukun";
    char: string;
} | {
    kind: "shadda";
    char: string;
} | {
    kind: "unknown";
    char: string;
};
const DIACRITICS = new Set([
    ...Object.keys(SHORT_VOWELS),
    ...Object.keys(TANWEEN),
    SUKUN,
    SHADDA,
    TATWEEL,
    "\u0670",
]);
export function tokenize(arabic: string): Token[] {
    const tokens: Token[] = [];
    const canonical = arabic.replace(/([\u064B-\u0650])\u0651/g, "\u0651$1");
    for (const char of canonical) {
        if (char === TATWEEL || char === " ")
            continue;
        if (SHORT_VOWELS[char]) {
            tokens.push({ kind: "vowel", char, latin: SHORT_VOWELS[char] });
            continue;
        }
        if (TANWEEN[char]) {
            tokens.push({ kind: "tanween", char, latin: TANWEEN[char] });
            continue;
        }
        if (char === SUKUN) {
            tokens.push({ kind: "sukun", char });
            continue;
        }
        if (char === SHADDA) {
            tokens.push({ kind: "shadda", char });
            continue;
        }
        if (HAMZA_SEATS.has(char) || char === MADDA) {
            tokens.push({
                kind: "consonant",
                char,
                letter: hamzaLetter,
                latin: hamzaLetter.latin,
                madda: char === MADDA,
            });
            continue;
        }
        const letter = byIsolated.get(char);
        if (letter) {
            tokens.push({
                kind: "consonant",
                char,
                letter,
                latin: letter.latin,
            });
            continue;
        }
        const stripped = char;
        const found = LETTERS.find((l) => l.isolated === stripped ||
            l.initial.replace(TATWEEL, "") === stripped ||
            l.medial.replace(TATWEEL, "") === stripped ||
            l.final.replace(TATWEEL, "") === stripped);
        if (found) {
            tokens.push({
                kind: "consonant",
                char,
                letter: found,
                latin: found.latin,
            });
            continue;
        }
        if (!DIACRITICS.has(char)) {
            tokens.push({ kind: "unknown", char });
        }
    }
    return tokens;
}
const IRREGULAR_WORDS: Record<string, string> = {
    "أُولَئِكَ": "ulaaʾika",
    "أُولَٰئِكَ": "ulaaʾika",
};
function transliterateWord(arabic: string): string {
    const irregular = IRREGULAR_WORDS[arabic];
    if (irregular)
        return irregular;
    const tokens = tokenize(arabic);
    let out = "";
    let i = 0;
    let afterArticle = false;
    const letterName = (token: Token | undefined) => token?.kind === "consonant" ? token.letter.name : undefined;
    const longVowelAt = (vowel: string, carrier: Token | undefined, following: Token | undefined) => {
        const name = letterName(carrier);
        if (vowel === "a" && (name === "alif" || name === "alif_maqsurah"))
            return "aa";
        if (following?.kind === "vowel" || following?.kind === "shadda")
            return null;
        if (vowel === "u" && name === "waw")
            return "uu";
        if (vowel === "i" && name === "ya")
            return "ii";
        return null;
    };
    const isArticleAt = (index: number) => {
        if (tokens[index]?.kind !== "consonant" || tokens[index].letter.name !== "alif")
            return false;
        if (letterName(tokens[index + 1]) !== "lam")
            return false;
        const third = tokens[index + 2];
        return third?.kind === "sukun" || (third?.kind === "consonant" && tokens[index + 3]?.kind === "shadda");
    };
    while (i < tokens.length) {
        const t = tokens[i];
        if (t.kind === "consonant") {
            const next = tokens[i + 1];
            const after = tokens[i + 2];
            const wasArticle = afterArticle;
            afterArticle = false;
            if (t.madda) {
                out += (out === "" ? "" : "ʾ") + "aa";
                i += 1;
                continue;
            }
            if (t.letter.name === "alif" && next?.kind === "vowel") {
                out += next.latin;
                i += 2;
                continue;
            }
            if (t.letter.name === "alif" && letterName(next) === "lam") {
                out += tokens[i - 1]?.kind === "vowel" ? "" : "a";
                afterArticle = true;
                i += 1;
                continue;
            }
            if (wasArticle &&
                t.letter.name === "lam" &&
                next?.kind === "consonant" &&
                after?.kind === "shadda") {
                i += 1;
                continue;
            }
            const base = t.letter.name === "taa_marbuta"
                ? "t"
                : t.letter.name === "hamza"
                    ? (out === "" ? "" : "ʾ")
                    : simplifyLatin(t.latin);
            if (next?.kind === "shadda") {
                const vowel = after?.kind === "vowel"
                    ? after.latin
                    : after?.kind === "tanween"
                        ? after.latin
                        : "";
                const carrier = after?.kind === "vowel" ? tokens[i + 3] : undefined;
                const long = after?.kind === "vowel"
                    ? longVowelAt(vowel, carrier, tokens[i + 4])
                    : null;
                if (long) {
                    out += base + base + long;
                    i += 4;
                    continue;
                }
                out += base + base + vowel;
                const skipsCarrier = after?.kind === "tanween" &&
                    after.latin === "an" &&
                    (letterName(tokens[i + 3]) === "alif" || letterName(tokens[i + 3]) === "alif_maqsurah");
                i += after?.kind === "vowel" || after?.kind === "tanween" ? (skipsCarrier ? 4 : 3) : 2;
                continue;
            }
            if (i === 0 && next?.kind === "vowel" && next.latin === "a" && isArticleAt(i + 2)) {
                out += base + "a";
                afterArticle = true;
                i += 3;
                continue;
            }
            if (next?.kind === "vowel") {
                const long = longVowelAt(next.latin, after, tokens[i + 3]);
                if (long) {
                    out += base + long;
                    i += 3;
                    continue;
                }
                out += base + next.latin;
                i += 2;
                continue;
            }
            if (next?.kind === "tanween") {
                out += base + next.latin;
                const skipsCarrier = next.latin === "an" && (letterName(after) === "alif" || letterName(after) === "alif_maqsurah");
                i += skipsCarrier ? 3 : 2;
                continue;
            }
            if (next?.kind === "sukun") {
                out += base;
                i += 2;
                continue;
            }
            if (t.letter.name === "alif") {
                out += "aa";
            }
            else if (t.letter.name !== "taa_marbuta") {
                out += base;
            }
            i += 1;
            continue;
        }
        if (t.kind === "vowel") {
            out += t.latin;
            i += 1;
            continue;
        }
        if (t.kind === "tanween") {
            out += t.latin;
            i += 1;
            continue;
        }
        i += 1;
    }
    return out;
}
export function transliterate(arabic: string): string {
    return arabic
        .split(/\s+/)
        .filter(Boolean)
        .map(transliterateWord)
        .join(" ");
}
function simplifyLatin(latin: string): string {
    const map: Record<string, string> = {
        ā: "aa",
        ī: "ii",
        ū: "uu",
        ḥ: "h",
        ṣ: "s",
        ḍ: "d",
        ṭ: "t",
        ẓ: "z",
        ʿ: "",
        ʾ: "",
    };
    return map[latin] ?? latin;
}
export function acceptedSounds(arabic: string | null | undefined, latin: string): string[] {
    const letter = arabic ? LETTERS.find((item) => [item.isolated, item.initial, item.medial, item.final].includes(arabic)) : undefined;
    return letter ? [letter.latin, ...(letter.alts ?? []), latin] : [latin];
}
const REVIEW_LABELS: Record<string, string> = {
    "ā": "aa",
    "ḥ": "h (deep)",
    "ṣ": "s (heavy)",
    "ḍ": "d (heavy)",
    "ṭ": "t (heavy)",
    "ẓ": "dh (heavy)",
};
export function reviewLabel(latin: string): string {
    return REVIEW_LABELS[latin] ?? latin;
}
const LETTER_NAMES: Record<string, string> = {
    ha: "deep h",
    ha_light: "h",
    sad: "heavy s",
    dad: "heavy d",
    ta_emphatic: "heavy t",
    za_emphatic: "heavy dh",
    ayn: "ʿayn",
    taa_marbuta: "ta marbuta",
    alif_maqsurah: "alif maqsura",
};
export function letterDisplayName(name: string): string {
    return LETTER_NAMES[name] ?? name.replaceAll("_", " ");
}
export function conceptDisplayTitle(title: string): string {
    return title.replace(/^[a-z_]+/, (name) => letterDisplayName(name));
}
export function sameAnswer(expected: string, given: string): boolean {
    const a = expected.trim().toLowerCase();
    const b = given.trim().toLowerCase();
    if (a === "" || b === "")
        return false;
    if (a === b)
        return true;
    const normalized = normalizeAnswer(expected);
    return normalized !== "" && normalized === normalizeAnswer(given);
}
export type ValidationResult = {
    correct: boolean;
    normalizedUser: string;
    normalizedExpected: string[];
    feedback?: string;
    hint?: string;
};
export const LONG_VOWEL_HINT = "Long vowels are written aa, ii, uu.";
const LENGTH_SPELLINGS: [RegExp, string][] = [
    [/ee/g, "ii"],
    [/oo/g, "uu"],
    [/ei/g, "ay"],
    [/ai/g, "ay"],
    [/ou/g, "aw"],
    [/au/g, "aw"],
];
export function lengthForms(normalized: string): string[] {
    const forms = new Set<string>();
    let all = normalized;
    for (const [pattern, replacement] of LENGTH_SPELLINGS) {
        const one = normalized.replace(pattern, replacement);
        if (one !== normalized)
            forms.add(one);
        all = all.replace(pattern, replacement);
    }
    if (all !== normalized)
        forms.add(all);
    return [...forms];
}
export function longVowelCount(value: string): number {
    const folded = value.toLowerCase().replace(/ee/g, "ii").replace(/oo/g, "uu");
    return (folded.match(/aa|ii|uu/g) ?? []).length;
}
function shortened(value: string): string {
    return value.replace(/aa/g, "a").replace(/ii/g, "i").replace(/uu/g, "u");
}
function isFullyVowelled(arabic: string): boolean {
    return arabic.split(/\s+/).filter(Boolean).every((word) => {
        const tokens = tokenize(word);
        return tokens.every((token, index) => {
            if (token.kind !== "consonant" || token.madda)
                return true;
            const next = tokens[index + 1];
            if (next && next.kind !== "consonant" && next.kind !== "unknown")
                return true;
            if (index === tokens.length - 1)
                return true;
            const previous = tokens[index - 1];
            const name = token.letter.name;
            if (name === "alif" && next?.kind === "consonant" && next.letter.name === "lam")
                return true;
            if (name === "lam" && previous?.kind === "consonant" && previous.letter.name === "alif")
                return true;
            const carrier = name === "alif" || name === "alif_maqsurah" || name === "waw" || name === "ya";
            return carrier && previous?.kind === "vowel";
        });
    });
}
export function validateAnswer(arabic: string | null | undefined, userAnswer: string, acceptedAnswers: string[]): ValidationResult {
    const normalizedUser = normalizeAnswer(userAnswer);
    const expected = [
        ...acceptedAnswers,
        ...(arabic && isFullyVowelled(arabic) ? [transliterate(arabic)] : []),
    ].map(normalizeAnswer);
    const uniqueExpected = [...new Set(expected.filter(Boolean))];
    const candidates = [normalizedUser, ...lengthForms(normalizedUser)];
    const correct = candidates.some((candidate) => uniqueExpected.includes(candidate));
    const result: ValidationResult = {
        correct,
        normalizedUser,
        normalizedExpected: uniqueExpected,
    };
    if (!correct && normalizedUser) {
        const all = [...acceptedAnswers, ...(arabic && isFullyVowelled(arabic) ? [transliterate(arabic)] : [])];
        const marked = (value: string) => /[ʿʾ3]/.test(value);
        const markedForms = all.filter(marked);
        const invented = (value: string) => markedForms.some((form) => fold(form, false, false) === fold(value, false, false) && longVowelCount(fold(form, false, true)) < longVowelCount(fold(value, false, false)));
        const targets = all.filter((value) => marked(value) || !invented(value));
        const shortOfLength = [true, false].some((spaces) => targets.some((value) => {
            const keepMarks = marked(value);
            const typed = fold(userAnswer, spaces, keepMarks);
            const target = fold(value, spaces, keepMarks);
            return [typed, ...lengthForms(typed)].some((form) => shortened(form) === shortened(target) && longVowelCount(form) < longVowelCount(target));
        }));
        if (shortOfLength)
            result.hint = LONG_VOWEL_HINT;
    }
    return result;
}
export function syllable(consonant: string, vowelMark: string): {
    arabic: string;
    latin: string;
} {
    const letter = byIsolated.get(consonant);
    const v = SHORT_VOWELS[vowelMark];
    if (!letter || !v) {
        throw new Error(`Invalid syllable: ${consonant}+${vowelMark}`);
    }
    return {
        arabic: consonant + vowelMark,
        latin: simplifyLatin(letter.latin) + v,
    };
}
