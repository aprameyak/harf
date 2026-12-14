import { transliterate, validateAnswer, normalizeAnswer, sameAnswer, syllable, } from "../src/lib/transliteration/engine";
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
assert(transliterate("هُدًى") === "hudan", "fathatan before alif maqsura");
assert(transliterate("بِالْبَيْتِ") === "bilbayti", "article after kasra prefix");
assert(transliterate("وَالْكِتَاب") === "walkitaab", "article after fatha prefix");
assert(transliterate("قَالَ") === "qaala", "long aa before lam is unchanged");
assert(validateAnswer("قُرْآن", "qur’aan", []).correct, "curly apostrophe");
assert(validateAnswer("قُرْآن", "qur`aan", []).correct, "backtick");
assert(validateAnswer("قُرْآن", "qurʻaan", []).correct, "modifier turned comma");
console.log("Transliteration engine tests passed.");
const reducedVowels = [
    ["كتاب", "kitaab", "ktaab"],
    ["قلم", "qalam", "qlm"],
    ["باب", "baab", "bb"],
    ["نور", "nuur", "nr"],
    ["سلام", "salaam", "slaam"],
    ["كتب", "kataba", "ktb"],
    ["مدرسة", "madrasa", "mdrsa"],
];
for (const [arabic, accepted, skeleton] of reducedVowels) {
    assert(validateAnswer(arabic, accepted, [accepted]).correct, `accepts ${accepted}`);
    assert(!validateAnswer(arabic, skeleton, [accepted]).correct, `rejects skeleton ${skeleton}`);
}
assert(!validateAnswer("كتب", "ktb", ["kataba", "kutub"]).correct, "ktb is not a reading of كتب");
assert(transliterate("جِدًّا") === "jiddan", "shadda before fathatan");
assert(transliterate("أُولَئِكَ") === "ulaaʾika", "ulaaʾika");
assert(validateAnswer("ظُهْر", "dhuhr", ["dhuhr", "zuhr"]).correct, "dhuhr for ظُهْر");
assert(validateAnswer("ظُهْر", "zuhr", ["dhuhr", "zuhr"]).correct, "zuhr for ظُهْر");
assert(!validateAnswer("ظُهْر", "thuhr", ["dhuhr", "zuhr"]).correct, "thuhr is not a reading of ظُهْر");
assert(!validateAnswer("ظُهْر", "duhr", ["dhuhr", "zuhr"]).correct, "duhr is not a reading of ظُهْر");
assert(sameAnswer("ʿ", "ʿ"), "ayn matches itself");
assert(!sameAnswer("ʿ", "ʾ"), "ayn does not match hamza");
assert(!sameAnswer("ʿ", ""), "empty answer never matches");
assert(!sameAnswer("", ""), "two empty answers never match");
assert(sameAnswer("Sh", " sh "), "case and spacing are ignored");
assert(transliterate("") === "", "empty string");
assert(transliterate("   ") === "", "whitespace only");
assert(transliterate("ـبَ") === "ba", "leading tatweel is ignored");
assert(transliterate("بَـ") === "ba", "trailing tatweel is ignored");
assert(transliterate("الْقَمَر") === "alqamar", "moon letter keeps the article lam");
assert(transliterate("وَالشَّمْس") === "washshams", "sun letter assimilates after a prefix");
assert(transliterate("بَ؟") === "ba", "punctuation is dropped");
assert(transliterate("١٢٣") === "", "arabic digits are dropped");
assert(transliterate("مُحَمَّد") === "muhammad", "shadda on mim");
assert(transliterate("بِسْمِ") === "bismi", "sukun between syllables");
console.log("Review and typing checks passed.");
