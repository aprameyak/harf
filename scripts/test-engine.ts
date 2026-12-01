import { transliterate, validateAnswer, normalizeAnswer, syllable, } from "../src/lib/transliteration/engine";
function assert(cond: boolean, msg: string) {
    if (!cond)
        throw new Error(msg);
}
assert(transliterate("بَ") === "ba", "ba");
assert(transliterate("بِ") === "bi", "bi");
assert(transliterate("بُ") === "bu", "bu");
assert(transliterate("كَتَبَ") === "kataba", "kataba");
assert(syllable("ك", "َ").latin === "ka", "ka syllable");
assert(normalizeAnswer("Ka Ta Ba") === "kataba", "normalize spaces");
assert(validateAnswer("كَتَبَ", "kataba", ["kataba"]).correct, "validate kataba");
assert(validateAnswer("كَتَبَ", "KATABA", ["kataba"]).correct, "validate case");
assert(!validateAnswer("كَتَبَ", "katiba", ["kataba"]).correct, "reject katiba");
assert(transliterate("مَدْرَسَة") === "madrasa", "taa marbuta pause");
assert(transliterate("مَدْرَسَةٌ") === "madrasatun", "taa marbuta tanween");
assert(transliterate("شُكْرًا") === "shukran", "fathatan carrier");
assert(transliterate("تَفَضَّلْ") === "tafaddal", "shadda after vowel");
assert(transliterate("سَيَّارَة") === "sayyaara", "shadda long vowel");
assert(transliterate("السَّلَامُ عَلَيْكُمْ") === "assalaamu alaykum", "sun letter article");
assert(transliterate("الْكِتَاب") === "alkitaab", "moon letter article");
assert(transliterate("اِبْن") === "ibn", "hamzat wasl");
assert(transliterate("عَرَبِيَّة") === "arabiyya", "shadda ya after kasra");
assert(transliterate("عَدُوَّة") === "aduwwa", "shadda waw after damma");
assert(transliterate("آخِر") === "aakhir", "initial alif madda");
assert(transliterate("قُرْآن") === "qurʾaan", "medial alif madda");
assert(transliterate("مَسْؤُول") === "masʾuul", "waw with hamza");
assert(transliterate("مَسْئُول") === "masʾuul", "ya with hamza");
assert(transliterate("قَرَأَ") === "qaraʾa", "final hamza on alif");
assert(transliterate("أَنَا") === "anaa", "initial hamza on alif");
assert(transliterate("سُؤَال") === "suʾaal", "hamza before long aa");
assert(normalizeAnswer(transliterate("جُزْء")) === "juz", "hamza after sukun");
console.log("Transliteration engine tests passed.");
