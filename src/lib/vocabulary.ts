export type VocabEntry = {
    id: string;
    arabic: string;
    latin: string;
    alts: string[];
    meaning: string;
    kind: "word" | "phrase";
    topic: string;
    note?: string;
};
export const TOPICS: {
    id: string;
    label: string;
}[] = [
    { id: "greetings", label: "Greetings" },
    { id: "numbers", label: "Numbers" },
    { id: "family", label: "Family and people" },
    { id: "food", label: "Food and drink" },
    { id: "verbs", label: "Verbs" },
    { id: "questions", label: "Questions" },
    { id: "days", label: "Days" },
    { id: "time", label: "Time" },
    { id: "places", label: "Places" },
    { id: "things", label: "Everyday things" },
    { id: "animals", label: "Animals" },
    { id: "nature", label: "Nature" },
    { id: "school", label: "School" },
    { id: "describing", label: "Describing" },
    { id: "colors", label: "Colors" },
    { id: "sentences", label: "Sentences" },
];
function ahForms(arabic: string, latin: string): string[] {
    const arabicWords = arabic.split(/\s+/);
    const latinWords = latin.split(/\s+/);
    if (arabicWords.length !== latinWords.length)
        return [];
    const slots = latinWords.flatMap((word, i) => (arabicWords[i].endsWith("ة") && /(?<!a)a$/.test(word) ? [i] : []));
    if (slots.length === 0 || slots.length > 3)
        return [];
    const forms: string[] = [];
    for (let mask = 1; mask < 1 << slots.length; mask++) {
        const words = [...latinWords];
        slots.forEach((slot, bit) => {
            if (mask & (1 << bit))
                words[slot] += "h";
        });
        forms.push(words.join(" "));
    }
    return forms;
}
function collapsed(latin: string): string {
    return latin.replace(/aa/g, "a").replace(/ii/g, "i").replace(/uu/g, "u");
}
function longHa(latin: string): string {
    return latin.replace(/\bhadhaa\b/g, "haadhaa").replace(/\bhadhihi\b/g, "haadhihi");
}
function entry(kind: VocabEntry["kind"], topic: string, id: string, arabic: string, latin: string, meaning: string, alts: string[] = [], note?: string): VocabEntry {
    const bases = [latin, ...ahForms(arabic, latin)];
    const generated = bases.flatMap((base) => {
        const digit = base.replaceAll("ʿ", "3");
        return [base, digit, longHa(base), longHa(digit)];
    });
    const rejected = new Set(bases.flatMap((base) => [base, base.replaceAll("ʿ", "3")].map(collapsed).filter((form) => form !== base && form !== base.replaceAll("ʿ", "3"))));
    const variants = [...new Set([...alts, ...generated])].filter((v) => v !== latin && !rejected.has(v));
    return { id, arabic, latin, alts: variants, meaning, kind, topic, ...(note ? { note } : {}) };
}
export function acceptedFor(id: string): string[] {
    const found = VOCABULARY.find((item) => item.id === id);
    if (!found)
        throw new Error(`Unknown vocabulary id ${id}`);
    return [found.latin, ...found.alts];
}
const w = (topic: string, id: string, arabic: string, latin: string, meaning: string, alts?: string[], note?: string) => entry("word", topic, id, arabic, latin, meaning, alts, note);
const p = (topic: string, id: string, arabic: string, latin: string, meaning: string, alts?: string[], note?: string) => entry("phrase", topic, id, arabic, latin, meaning, alts, note);
export const VOCABULARY: VocabEntry[] = [
    w("school", "kitaab", "كِتَاب", "kitaab", "book"),
    w("school", "qalam", "قَلَم", "qalam", "pen"),
    w("school", "madrasa", "مَدْرَسَة", "madrasa", "school", ["madrasah"]),
    w("greetings", "salaam", "سَلَام", "salaam", "peace"),
    w("nature", "shams", "شَمْس", "shams", "sun"),
    w("nature", "nuur", "نُور", "nuur", "light"),
    w("places", "bayt", "بَيْت", "bayt", "house"),
    w("places", "maktab", "مَكْتَب", "maktab", "office"),
    w("school", "taalib", "طَالِب", "taalib", "student", [], "Masculine form. A woman student is taaliba."),
    w("describing", "kabiir", "كَبِير", "kabiir", "big"),
    w("describing", "saghiir", "صَغِير", "saghiir", "small"),
    w("things", "baab", "بَاب", "baab", "door"),
    w("food", "maa", "مَاء", "maa", "water"),
    w("nature", "samaa", "سَمَاء", "samaa", "sky"),
    w("nature", "shajara", "شَجَرَة", "shajara", "tree", ["shajarah"]),
    w("verbs", "kataba", "كَتَبَ", "kataba", "he wrote"),
    w("verbs", "darasa", "دَرَسَ", "darasa", "he studied"),
    w("verbs", "yaktubu", "يَكْتُبُ", "yaktubu", "he writes"),
    p("sentences", "big-house", "هَذَا بَيْتٌ كَبِيرٌ", "hadhaa baytun kabiirun", "this is a big house", ["hadha baytun kabirun", "haadhaa baytun kabiirun"]),
    p("sentences", "useful-lesson", "هَذَا دَرْسٌ مُفِيدٌ", "hadhaa darsun mufiidun", "this is a useful lesson", ["hadha darsun mufidun"]),
    p("sentences", "to-school", "إِلَى الْمَدْرَسَةِ", "ilaa almadrasati", "to the school", ["ila almadrasati"]),
    p("sentences", "in-garden", "فِي الْحَدِيقَةِ", "fii alhadiiqati", "in the garden", ["fi alhadiqati"]),
    p("sentences", "in-morning", "فِي الصَّبَاحِ", "fii assabaahi", "in the morning", ["fi assabah"]),
    p("sentences", "read-book", "قَرَأَ الْكِتَابَ", "qaraʾa alkitaaba", "he read the book", ["qaraa alkitaaba", "qara'a alkitaaba"]),
    p("sentences", "under-tree", "تَحْتَ الشَّجَرَةِ", "tahta ashshajarati", "under the tree"),
    p("sentences", "student-wrote", "كَتَبَ الطَّالِبُ", "kataba attaalibu", "the student wrote"),
    p("sentences", "boy-went", "ذَهَبَ الْوَلَدُ إِلَى الْمَدْرَسَةِ", "dhahaba alwaladu ilaa almadrasati", "the boy went to the school", ["dhahaba alwaladu ila almadrasati"]),
    w("greetings", "marhaban", "مَرْحَبًا", "marhaban", "hello"),
    w("greetings", "ahlan", "أَهْلًا", "ahlan", "hi, welcome"),
    w("greetings", "shukran", "شُكْرًا", "shukran", "thank you"),
    w("greetings", "afwan", "عَفْوًا", "ʿafwan", "you're welcome", ["afwan"], "ʿ is a deep sound from the throat. For now, say afwan; the course teaches ʿ later."),
    w("greetings", "naam", "نَعَمْ", "naʿam", "yes", ["naam", "nam"]),
    w("greetings", "laa", "لَا", "laa", "no"),
    w("greetings", "tafaddal", "تَفَضَّلْ", "tafaddal", "please, go ahead", [], "Said to a man when offering something or inviting him in."),
    w("greetings", "mabruuk", "مَبْرُوك", "mabruuk", "congratulations"),
    p("greetings", "salaam-alaykum", "السَّلَامُ عَلَيْكُمْ", "assalaamu ʿalaykum", "peace be upon you", ["assalaamu alaykum", "as-salaamu alaykum", "assalamu alaikum"], "The standard Muslim greeting, used across the Arabic-speaking world."),
    p("greetings", "wa-alaykum", "وَعَلَيْكُمُ السَّلَام", "wa ʿalaykumu assalaam", "and upon you, peace", ["wa alaykumu assalaam", "wa alaykum assalaam", "wa alaikum assalam"], "The reply to assalaamu ʿalaykum."),
    p("greetings", "sabah-khayr", "صَبَاحُ الْخَيْرِ", "sabaahu alkhayri", "good morning", ["sabaah alkhayr", "sabah alkhair"]),
    p("greetings", "sabah-nuur", "صَبَاحُ النُّورِ", "sabaahu annuuri", "good morning (reply)", ["sabaah annuur"], "Literally morning of light, the usual reply."),
    p("greetings", "masaa-khayr", "مَسَاءُ الْخَيْرِ", "masaaʾu alkhayri", "good evening", ["masaa alkhayr", "masa alkhair"], "ʾ is a brief catch in the throat, like the pause in uh-oh. You can skip it when typing."),
    p("greetings", "maa-salaama", "مَعَ السَّلَامَةِ", "maʿa assalaamati", "goodbye", ["maa assalaama", "maa assalaamah", "ma assalama"], "Literally with safety."),
    p("greetings", "ilaa-liqaa", "إِلَى اللِّقَاءِ", "ilaa alliqaaʾi", "see you later", ["ilaa alliqaa", "ila alliqa"]),
    p("greetings", "kayfa-haaluka", "كَيْفَ حَالُكَ", "kayfa haaluka", "how are you?", ["kayfa haluka"], "Said to a man."),
    p("greetings", "ana-bikhayr", "أَنَا بِخَيْرٍ", "anaa bikhayrin", "I am fine", ["anaa bikhayr", "ana bikhayr"]),
    p("greetings", "ahlan-wa-sahlan", "أَهْلًا وَسَهْلًا", "ahlan wa sahlan", "welcome (said to a guest)"),
    p("greetings", "shukran-jaziilan", "شُكْرًا جَزِيلًا", "shukran jaziilan", "thank you very much", ["shukran jazilan"]),
    p("greetings", "min-fadlika", "مِنْ فَضْلِكَ", "min fadlika", "please", [], "Said to a man."),
    p("greetings", "tusbih", "تُصْبِحُ عَلَى خَيْرٍ", "tusbihu ʿalaa khayrin", "good night", ["tusbih ala khayr", "tusbih alaa khayr"], "Said to a man."),
    p("greetings", "maa-ismuka", "مَا اِسْمُكَ", "maa ismuka", "what is your name?", [], "Said to a man."),
    p("greetings", "ismii-ahmad", "اِسْمِي أَحْمَد", "ismii ahmad", "my name is Ahmad"),
    w("numbers", "sifr", "صِفْر", "sifr", "zero"),
    w("numbers", "waahid", "وَاحِد", "waahid", "one"),
    w("numbers", "ithnaan", "اِثْنَان", "ithnaan", "two"),
    w("numbers", "thalaatha", "ثَلَاثَة", "thalaatha", "three", ["thalaathah"]),
    w("numbers", "arbaa", "أَرْبَعَة", "arbaʿa", "four", ["arbaa", "arbaʿah"]),
    w("numbers", "khamsa", "خَمْسَة", "khamsa", "five", ["khamsah"]),
    w("numbers", "sitta", "سِتَّة", "sitta", "six", ["sittah"]),
    w("numbers", "sabaa", "سَبْعَة", "sabʿa", "seven", ["sabaa", "sabʿah"]),
    w("numbers", "thamaaniya", "ثَمَانِيَة", "thamaaniya", "eight", ["thamaaniyah", "thamaniya"]),
    w("numbers", "tisaa", "تِسْعَة", "tisʿa", "nine", ["tisaa", "tisʿah"]),
    w("numbers", "ashara", "عَشَرَة", "ʿashara", "ten", ["ashara", "ʿasharah"]),
    w("family", "umm", "أُمّ", "umm", "mother"),
    w("family", "ab", "أَب", "ab", "father"),
    w("family", "akh", "أَخ", "akh", "brother"),
    w("family", "ukht", "أُخْت", "ukht", "sister"),
    w("family", "ibn", "اِبْن", "ibn", "son"),
    w("family", "ibna", "اِبْنَة", "ibna", "daughter", ["ibnah"]),
    w("family", "jadd", "جَدّ", "jadd", "grandfather"),
    w("family", "jadda", "جَدَّة", "jadda", "grandmother", ["jaddah"]),
    w("family", "walad", "وَلَد", "walad", "boy"),
    w("family", "bint", "بِنْت", "bint", "girl"),
    w("family", "rajul", "رَجُل", "rajul", "man"),
    w("family", "tifl", "طِفْل", "tifl", "child"),
    w("family", "sadiiq", "صَدِيق", "sadiiq", "friend", [], "Masculine form. A woman friend is sadiiqa."),
    w("family", "usra", "أُسْرَة", "usra", "family", ["usrah"]),
    w("food", "khubz", "خُبْز", "khubz", "bread"),
    w("food", "haliib", "حَلِيب", "haliib", "milk"),
    w("food", "qahwa", "قَهْوَة", "qahwa", "coffee", ["qahwah"]),
    w("food", "shaay", "شَاي", "shaay", "tea"),
    w("food", "asiir", "عَصِير", "ʿasiir", "juice", ["asiir"]),
    w("food", "lahm", "لَحْم", "lahm", "meat"),
    w("food", "samak", "سَمَك", "samak", "fish"),
    w("food", "dajaaj", "دَجَاج", "dajaaj", "chicken"),
    w("food", "aruzz", "أَرُزّ", "aruzz", "rice", ["ruzz"]),
    w("food", "bayd", "بَيْض", "bayd", "eggs"),
    w("food", "jubn", "جُبْن", "jubn", "cheese"),
    w("food", "tuffaah", "تُفَّاح", "tuffaah", "apple"),
    w("food", "mawz", "مَوْز", "mawz", "banana"),
    w("food", "burtuqaal", "بُرْتُقَال", "burtuqaal", "orange"),
    w("food", "tamr", "تَمْر", "tamr", "dates"),
    w("food", "milh", "مِلْح", "milh", "salt"),
    w("food", "sukkar", "سُكَّر", "sukkar", "sugar"),
    w("food", "asal", "عَسَل", "ʿasal", "honey", ["asal"]),
    w("food", "zayt", "زَيْت", "zayt", "oil"),
    w("food", "taam", "طَعَام", "taʿaam", "food", ["ta3aam"]),
    w("food", "faakiha", "فَاكِهَة", "faakiha", "fruit", ["faakihah"]),
    w("verbs", "dhahaba", "ذَهَبَ", "dhahaba", "he went"),
    w("verbs", "akala", "أَكَلَ", "akala", "he ate"),
    w("verbs", "shariba", "شَرِبَ", "shariba", "he drank"),
    w("verbs", "jalasa", "جَلَسَ", "jalasa", "he sat"),
    w("verbs", "naama", "نَامَ", "naama", "he slept"),
    w("verbs", "amila", "عَمِلَ", "ʿamila", "he worked", ["amila"]),
    w("verbs", "samia", "سَمِعَ", "samiʿa", "he heard", ["samia"]),
    w("verbs", "fahima", "فَهِمَ", "fahima", "he understood"),
    w("verbs", "fataha", "فَتَحَ", "fataha", "he opened"),
    w("verbs", "aghlaqa", "أَغْلَقَ", "aghlaqa", "he closed"),
    w("verbs", "dakhala", "دَخَلَ", "dakhala", "he entered"),
    w("verbs", "kharaja", "خَرَجَ", "kharaja", "he went out"),
    w("verbs", "wasala", "وَصَلَ", "wasala", "he arrived"),
    w("verbs", "rajaa", "رَجَعَ", "rajaʿa", "he returned", ["rajaa"]),
    w("verbs", "saafara", "سَافَرَ", "saafara", "he travelled"),
    w("verbs", "laiba", "لَعِبَ", "laʿiba", "he played", ["laiba"]),
    w("verbs", "tabakha", "طَبَخَ", "tabakha", "he cooked"),
    w("verbs", "arafa", "عَرَفَ", "ʿarafa", "he knew", ["arafa"]),
    w("verbs", "yashrabu", "يَشْرَبُ", "yashrabu", "he drinks"),
    w("questions", "maa-what", "مَا", "maa", "what"),
    w("questions", "man", "مَنْ", "man", "who"),
    w("questions", "ayna", "أَيْنَ", "ayna", "where"),
    w("questions", "mataa", "مَتَى", "mataa", "when"),
    w("questions", "kayfa", "كَيْفَ", "kayfa", "how"),
    w("questions", "limaadhaa", "لِمَاذَا", "limaadhaa", "why", ["limadha"]),
    w("questions", "kam", "كَمْ", "kam", "how many"),
    w("questions", "hal", "هَلْ", "hal", "yes or no question word", [], "Placed at the start of a sentence to turn it into a yes or no question."),
    w("questions", "hadhaa", "هَذَا", "hadhaa", "this (masculine)", ["hadha"]),
    w("questions", "hadhihi", "هَذِهِ", "hadhihi", "this (feminine)"),
    w("questions", "hunaa", "هُنَا", "hunaa", "here"),
    w("questions", "hunaaka", "هُنَاكَ", "hunaaka", "there"),
    w("questions", "anaa", "أَنَا", "anaa", "I"),
    w("questions", "anta", "أَنْتَ", "anta", "you (to a man)"),
    p("questions", "maa-hadhaa", "مَا هَذَا", "maa hadhaa", "what is this?", ["ma hadha"]),
    p("questions", "kam-hadhaa", "بِكَمْ هَذَا", "bikam hadhaa", "how much is this?", ["bikam hadha"]),
    p("questions", "ayna-madrasa", "أَيْنَ الْمَدْرَسَة", "ayna almadrasa", "where is the school?", ["ayna almadrasah"]),
    p("questions", "ayna-matam", "أَيْنَ الْمَطْعَم", "ayna almatʿam", "where is the restaurant?", ["ayna almatam"]),
    p("questions", "min-ayna", "مِنْ أَيْنَ أَنْتَ", "min ayna anta", "where are you from?", [], "Said to a man."),
    p("questions", "hal-taalib", "هَلْ أَنْتَ طَالِب", "hal anta taalib", "are you a student?", ["hal anta talib"], "Said to a man."),
    w("days", "ahad", "الْأَحَد", "alahad", "Sunday", ["al-ahad"]),
    w("days", "ithnayn", "الإِثْنَيْن", "alithnayn", "Monday", ["al-ithnayn"]),
    w("days", "thulaathaa", "الثُّلَاثَاء", "aththulaathaa", "Tuesday", ["aththulaathaaʾ", "ath-thulaathaa", "aththulatha"]),
    w("days", "arbiaa", "الْأَرْبِعَاء", "alarbiʿaa", "Wednesday", ["alarbiʿaaʾ", "alarbiaa", "al-arbiʿaa"]),
    w("days", "khamiis", "الْخَمِيس", "alkhamiis", "Thursday", ["al-khamiis"]),
    w("days", "jumua", "الْجُمُعَة", "aljumuʿa", "Friday", ["aljumua", "al-jumuʿa", "aljumuah"]),
    w("days", "sabt", "السَّبْت", "assabt", "Saturday", ["as-sabt"]),
    w("time", "yawm", "يَوْم", "yawm", "day"),
    w("time", "layl", "لَيْل", "layl", "night"),
    w("time", "sabaah", "صَبَاح", "sabaah", "morning"),
    w("time", "masaa", "مَسَاء", "masaa", "evening"),
    w("time", "alyawm", "الْيَوْم", "alyawm", "today", ["al-yawm"]),
    w("time", "ghadan", "غَدًا", "ghadan", "tomorrow"),
    w("time", "ams", "أَمْس", "ams", "yesterday"),
    w("time", "waqt", "وَقْت", "waqt", "time"),
    w("time", "saaa", "سَاعَة", "saaʿa", "hour", ["saaʿah", "saa3a", "saa3ah"]),
    w("time", "usbuu", "أُسْبُوع", "usbuuʿ", "week", ["usbuu"]),
    w("time", "shahr", "شَهْر", "shahr", "month"),
    w("time", "sana", "سَنَة", "sana", "year", ["sanah"]),
    w("places", "masjid", "مَسْجِد", "masjid", "mosque"),
    w("places", "suuq", "سُوق", "suuq", "market"),
    w("places", "matam", "مَطْعَم", "matʿam", "restaurant", ["matam"]),
    w("places", "mataar", "مَطَار", "mataar", "airport"),
    w("places", "mustashfaa", "مُسْتَشْفَى", "mustashfaa", "hospital", ["mustashfa"]),
    w("places", "jaamia", "جَامِعَة", "jaamiʿa", "university", ["jaamia", "jaamiʿah"]),
    w("places", "madiina", "مَدِينَة", "madiina", "city", ["madinah"]),
    w("places", "qarya", "قَرْيَة", "qarya", "village", ["qaryah"]),
    w("places", "shaarii", "شَارِع", "shaariʿ", "street", ["shaari"]),
    w("places", "hadiiqa", "حَدِيقَة", "hadiiqa", "garden", ["hadiiqah"]),
    w("places", "maktaba", "مَكْتَبَة", "maktaba", "library", ["maktabah"]),
    w("places", "funduq", "فُنْدُق", "funduq", "hotel"),
    w("places", "ghurfa", "غُرْفَة", "ghurfa", "room", ["ghurfah"]),
    w("places", "matbakh", "مَطْبَخ", "matbakh", "kitchen"),
    w("things", "sayyaara", "سَيَّارَة", "sayyaara", "car", ["sayyarah"]),
    w("things", "haatif", "هَاتِف", "haatif", "phone"),
    w("things", "haasuub", "حَاسُوب", "haasuub", "computer"),
    w("things", "miftaah", "مِفْتَاح", "miftaah", "key"),
    w("things", "taawila", "طَاوِلَة", "taawila", "table", ["taawilah"]),
    w("things", "kursii", "كُرْسِيّ", "kursii", "chair", ["kursiyy"]),
    w("things", "naafidha", "نَافِذَة", "naafidha", "window", ["naafidhah"]),
    w("animals", "kalb", "كَلْب", "kalb", "dog"),
    w("animals", "qitta", "قِطَّة", "qitta", "cat", ["qittah"]),
    w("animals", "hisaan", "حِصَان", "hisaan", "horse"),
    w("nature", "qamar", "قَمَر", "qamar", "moon"),
    w("nature", "najm", "نَجْم", "najm", "star"),
    w("nature", "bahr", "بَحْر", "bahr", "sea"),
    w("nature", "nahr", "نَهْر", "nahr", "river"),
    w("nature", "jabal", "جَبَل", "jabal", "mountain"),
    w("nature", "warda", "وَرْدَة", "warda", "rose", ["wardah"]),
    w("describing", "jamiil", "جَمِيل", "jamiil", "beautiful"),
    w("describing", "jadiid", "جَدِيد", "jadiid", "new"),
    w("describing", "qadiim", "قَدِيم", "qadiim", "old (for things)"),
    w("describing", "tawiil", "طَوِيل", "tawiil", "long, tall"),
    w("describing", "qasiir", "قَصِير", "qasiir", "short"),
    w("describing", "sariia", "سَرِيع", "sariiʿ", "fast", ["sariia", "sariʿ"]),
    w("describing", "sahl", "سَهْل", "sahl", "easy"),
    w("describing", "saab", "صَعْب", "saʿb", "difficult", ["sab", "sa3b"]),
    w("describing", "haar", "حَارّ", "haarr", "hot", ["haar"]),
    w("describing", "baarid", "بَارِد", "baarid", "cold"),
    w("describing", "hulw", "حُلْو", "hulw", "sweet"),
    w("describing", "jayyid", "جَيِّد", "jayyid", "good"),
    w("describing", "saiid", "سَعِيد", "saʿiid", "happy", ["saiid"]),
    w("describing", "haziin", "حَزِين", "haziin", "sad"),
    w("describing", "kathiir", "كَثِير", "kathiir", "a lot"),
    w("describing", "qaliil", "قَلِيل", "qaliil", "a little"),
    w("colors", "abyad", "أَبْيَض", "abyad", "white"),
    w("colors", "aswad", "أَسْوَد", "aswad", "black"),
    w("colors", "ahmar", "أَحْمَر", "ahmar", "red"),
    w("colors", "azraq", "أَزْرَق", "azraq", "blue"),
    w("colors", "akhdar", "أَخْضَر", "akhdar", "green"),
    w("colors", "asfar", "أَصْفَر", "asfar", "yellow"),
    p("sentences", "anaa-taalib", "أَنَا طَالِب", "anaa taalib", "I am a student", ["ana talib"], "A man says this. A woman says anaa taaliba."),
    p("sentences", "laa-afham", "لَا أَفْهَم", "laa afham", "I don't understand", ["la afham"]),
    p("sentences", "uhibb-qahwa", "أُحِبُّ الْقَهْوَة", "uhibbu alqahwa", "I like coffee", ["uhibbu alqahwah"]),
    p("sentences", "ashrab-maa", "أَشْرَبُ الْمَاء", "ashrabu almaa", "I drink water", ["ashrabu alma"]),
    p("sentences", "adhhab-madrasa", "أَذْهَبُ إِلَى الْمَدْرَسَة", "adhhabu ilaa almadrasa", "I go to school", ["adhhabu ila almadrasah"]),
    p("sentences", "uriid-qahwa", "أُرِيدُ قَهْوَة", "uriidu qahwa", "I want coffee", ["uridu qahwah"]),
    p("sentences", "kitaabii", "هَذَا كِتَابِي", "hadhaa kitaabii", "this is my book", ["hadha kitabi", "haadhaa kitaabii"]),
    p("sentences", "sayyaara-jadiida", "هَذِهِ سَيَّارَة جَدِيدَة", "hadhihi sayyaara jadiida", "this is a new car", ["hadhihi sayyarah jadidah"], "Car is feminine, so the adjective ends in -a."),
    p("sentences", "alyawm-jumua", "الْيَوْم الْجُمُعَة", "alyawm aljumuʿa", "today is Friday", ["alyawm aljumua"]),
    p("sentences", "ghadan-ahad", "غَدًا الْأَحَد", "ghadan alahad", "tomorrow is Sunday"),
];
const SIMILAR_IDS: string[][] = [
    ["marhaban", "ahlan", "ahlan-wa-sahlan", "salaam"],
    ["maa-salaama", "ilaa-liqaa"],
    ["lahm", "dajaaj", "samak"],
    ["ghurfa", "matbakh"],
    ["ibn", "walad", "tifl"],
    ["ibna", "bint", "tifl"],
    ["sabah-khayr", "sabah-nuur"],
    ["fahima", "arafa"],
];
const CATEGORY_IDS: Record<string, string[]> = {
    faakiha: ["tuffaah", "mawz", "burtuqaal", "tamr"],
    taam: VOCABULARY.filter((e) => e.topic === "food" && e.id !== "taam").map((e) => e.id),
};
export function isCategoryWord(id: string): boolean {
    return id in CATEGORY_IDS;
}
export function areSimilar(a: string, b: string): boolean {
    return (SIMILAR_IDS.some((group) => group.includes(a) && group.includes(b)) ||
        CATEGORY_IDS[a]?.includes(b) ||
        CATEGORY_IDS[b]?.includes(a) ||
        false);
}
