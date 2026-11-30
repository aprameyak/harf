export type VocabEntry = {
    id: string;
    arabic: string;
    latin: string;
    alts: string[];
    meaning: string;
    kind: "word" | "phrase";
};
export const VOCABULARY: VocabEntry[] = [
    { id: "kitaab", arabic: "كِتَاب", latin: "kitaab", alts: ["kitab"], meaning: "book", kind: "word" },
    { id: "qalam", arabic: "قَلَم", latin: "qalam", alts: [], meaning: "pen", kind: "word" },
    { id: "madrasa", arabic: "مَدْرَسَة", latin: "madrasa", alts: ["madrasah"], meaning: "school", kind: "word" },
    { id: "salaam", arabic: "سَلَام", latin: "salaam", alts: ["salam"], meaning: "peace", kind: "word" },
    { id: "shams", arabic: "شَمْس", latin: "shams", alts: [], meaning: "sun", kind: "word" },
    { id: "nuur", arabic: "نُور", latin: "nuur", alts: ["nur"], meaning: "light", kind: "word" },
    { id: "bayt", arabic: "بَيْت", latin: "bayt", alts: ["bayit"], meaning: "house", kind: "word" },
    { id: "maktab", arabic: "مَكْتَب", latin: "maktab", alts: [], meaning: "office", kind: "word" },
    { id: "taalib", arabic: "طَالِب", latin: "taalib", alts: ["talib"], meaning: "student", kind: "word" },
    { id: "kabiir", arabic: "كَبِير", latin: "kabiir", alts: ["kabir"], meaning: "big", kind: "word" },
    { id: "saghiir", arabic: "صَغِير", latin: "saghiir", alts: ["saghir"], meaning: "small", kind: "word" },
    { id: "baab", arabic: "بَاب", latin: "baab", alts: ["bab"], meaning: "door", kind: "word" },
    { id: "maa", arabic: "مَاء", latin: "maa", alts: ["ma"], meaning: "water", kind: "word" },
    { id: "samaa", arabic: "سَمَاء", latin: "samaa", alts: ["sama"], meaning: "sky", kind: "word" },
    { id: "shajara", arabic: "شَجَرَة", latin: "shajara", alts: ["shajarah"], meaning: "tree", kind: "word" },
    { id: "kataba", arabic: "كَتَبَ", latin: "kataba", alts: [], meaning: "he wrote", kind: "word" },
    { id: "darasa", arabic: "دَرَسَ", latin: "darasa", alts: [], meaning: "he studied", kind: "word" },
    { id: "yaktubu", arabic: "يَكْتُبُ", latin: "yaktubu", alts: [], meaning: "he writes", kind: "word" },
    { id: "big-house", arabic: "هَذَا بَيْتٌ كَبِيرٌ", latin: "hadhaa baytun kabiirun", alts: ["hadha baytun kabirun"], meaning: "this is a big house", kind: "phrase" },
    { id: "useful-lesson", arabic: "هَذَا دَرْسٌ مُفِيدٌ", latin: "hadhaa darsun mufiidun", alts: ["hadha darsun mufidun"], meaning: "this is a useful lesson", kind: "phrase" },
    { id: "to-school", arabic: "إِلَى الْمَدْرَسَةِ", latin: "ilaa almadrasati", alts: ["ila almadrasati"], meaning: "to the school", kind: "phrase" },
    { id: "in-garden", arabic: "فِي الْحَدِيقَةِ", latin: "fii alhadiiqati", alts: ["fi alhadiqati"], meaning: "in the garden", kind: "phrase" },
    { id: "in-morning", arabic: "فِي الصَّبَاحِ", latin: "fii assabaahi", alts: ["fi assabah"], meaning: "in the morning", kind: "phrase" },
    { id: "read-book", arabic: "قَرَأَ الْكِتَابَ", latin: "qaraa alkitaaba", alts: ["qara'a alkitaaba"], meaning: "he read the book", kind: "phrase" },
    { id: "under-tree", arabic: "تَحْتَ الشَّجَرَةِ", latin: "tahta ashshajarati", alts: [], meaning: "under the tree", kind: "phrase" },
    { id: "student-wrote", arabic: "كَتَبَ الطَّالِبُ", latin: "kataba attaalibu", alts: ["kataba alttaalibu"], meaning: "the student wrote", kind: "phrase" },
    { id: "boy-went", arabic: "ذَهَبَ الْوَلَدُ إِلَى الْمَدْرَسَةِ", latin: "dhahaba alwaladu ilaa almadrasati", alts: ["dhahaba alwaladu ila almadrasati"], meaning: "the boy went to the school", kind: "phrase" },
];
