import { VOCABULARY, areSimilar, isCategoryWord, type VocabEntry } from "../src/lib/vocabulary";
import { normalizeAnswer } from "../src/lib/transliteration/engine";
import type { ExInput } from "./seed-types";
import type { LessonDef, UnitDef } from "./curriculum";

type LessonPlan = {
  slug: string;
  title: string;
  description: string;
  ids: string[];
};

type UnitPlan = {
  slug: string;
  title: string;
  description: string;
  stage: number;
  lessons: LessonPlan[];
};

const MASCULINE_TOPICS = new Set(["describing", "colors"]);

const byId = new Map(VOCABULARY.map((entry) => [entry.id, entry]));

function entriesOf(ids: string[]): VocabEntry[] {
  return ids.map((id) => {
    const entry = byId.get(id);
    if (!entry) throw new Error(`Unknown vocabulary id: ${id}`);
    return entry;
  });
}

function weight(a: string, b: string): number {
  let h = 2166136261;
  for (const ch of a + "|" + b) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function distractors(entry: VocabEntry, pool: VocabEntry[], key: (e: VocabEntry) => string): string[] {
  const own = normalizeAnswer(key(entry));
  const fromPool = (list: VocabEntry[]) =>
    list
      .filter((e) => e.id !== entry.id && e.kind === entry.kind && !areSimilar(entry.id, e.id) && normalizeAnswer(key(e)) !== own)
      .sort((a, b) => weight(entry.id, a.id) - weight(entry.id, b.id));
  const picked: VocabEntry[] = [];
  const seen = new Set<string>([own]);
  for (const candidate of [...fromPool(pool), ...fromPool(VOCABULARY)]) {
    const normalized = normalizeAnswer(key(candidate));
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    picked.push(candidate);
    if (picked.length === 3) break;
  }
  return picked.map(key);
}

function introText(entry: VocabEntry): string {
  const line = `${entry.latin} means "${entry.meaning}".`;
  const note = entry.note ?? (MASCULINE_TOPICS.has(entry.topic) ? "This is the masculine form." : undefined);
  const marks: string[] = [];
  if (entry.latin.includes("ʿ") && !note?.includes("ʿ"))
    marks.push("ʿ is a deep sound from the throat. You can type it as 3 or leave it out.");
  if (entry.latin.includes("ʾ") && !note?.includes("ʾ"))
    marks.push("ʾ is a brief catch in the throat. You can skip it when typing, and it is often not written at the end of a word.");
  return [line, note, ...marks].filter(Boolean).join("\n");
}

function buildLesson(plan: LessonPlan, unitPool: VocabEntry[]): LessonDef {
  const entries = entriesOf(plan.ids);
  const words = entries.filter((e) => e.kind === "word");
  const exercises: ExInput[] = [];

  for (const entry of entries) {
    exercises.push({
      type: "intro",
      promptArabic: entry.arabic,
      promptText: introText(entry),
      correctAnswers: ["continue"],
      conceptKeys: [],
    });
  }

  for (const entry of entries) {
    exercises.push({
      type: "arabic_to_latin_mc",
      promptArabic: entry.arabic,
      promptText: "What does this mean?",
      correctAnswers: [entry.meaning],
      distractors: distractors(entry, unitPool, (e) => e.meaning),
      explanation: `${entry.latin} means "${entry.meaning}".`,
      conceptKeys: [],
    });
  }

  const reversed = [...entries].reverse().slice(0, 2);
  for (const entry of reversed) {
    if (entry.kind === "word") {
      exercises.push({
        type: "latin_to_arabic_mc",
        promptLatin: entry.meaning,
        promptText: "Which one means this?",
        correctAnswers: [entry.arabic],
        options: [entry.arabic, ...distractors(entry, unitPool, (e) => e.arabic)],
        explanation: `${entry.arabic} is ${entry.latin}.`,
        conceptKeys: [],
      });
    } else {
      exercises.push({
        type: "arabic_to_latin_mc",
        promptArabic: entry.arabic,
        promptText: "How is this said?",
        correctAnswers: [entry.latin, ...entry.alts],
        distractors: distractors(entry, unitPool, (e) => e.latin),
        explanation: `${entry.latin} means "${entry.meaning}".`,
        conceptKeys: [],
      });
    }
  }

  const matchable = words.reduce<VocabEntry[]>((kept, entry) => {
    if (isCategoryWord(entry.id) || kept.some((other) => areSimilar(entry.id, other.id))) return kept;
    return [...kept, entry];
  }, []);

  if (matchable.length >= 3 && words.length === entries.length) {
    exercises.push({
      type: "matching",
      promptText: "Match each word to its meaning",
      correctAnswers: matchable.map((e) => `${e.arabic}=${e.meaning}`),
      options: matchable.map((e) => e.arabic),
      tokens: matchable.map((e) => e.meaning),
      explanation: "Nicely matched.",
      conceptKeys: [],
    });
  }

  for (const entry of entries.slice(-2)) {
    exercises.push({
      type: "type_transliteration",
      promptArabic: entry.arabic,
      promptText: `Type the sounds. It means "${entry.meaning}".`,
      correctAnswers: [entry.latin, ...entry.alts],
      explanation: `${entry.latin} means "${entry.meaning}".`,
      conceptKeys: [],
    });
  }

  return {
    slug: plan.slug,
    title: plan.title,
    description: plan.description,
    xpReward: 20,
    estimatedMin: 4,
    exercises,
  };
}

function buildUnit(plan: UnitPlan): UnitDef {
  const unitPool = entriesOf(plan.lessons.flatMap((l) => l.ids));
  return {
    slug: plan.slug,
    title: plan.title,
    description: plan.description,
    stage: plan.stage,
    lessons: plan.lessons.map((lesson) => buildLesson(lesson, unitPool)),
  };
}

const PLANS: Record<string, UnitPlan> = {
  greetings: {
    slug: "greetings",
    title: "Greetings",
    description: "Say hello, give thanks and introduce yourself.",
    stage: 0,
    lessons: [
      { slug: "hello-and-thanks", title: "Hello and thank you", description: "The first words to say to anyone.", ids: ["marhaban", "shukran", "afwan"] },
      { slug: "yes-and-no", title: "Yes, no and polite replies", description: "Short replies you will use constantly.", ids: ["naam", "laa", "tafaddal", "mabruuk"] },
      { slug: "salaam", title: "Peace be upon you", description: "The greeting and its reply, plus good morning.", ids: ["salaam-alaykum", "wa-alaykum", "sabah-khayr", "sabah-nuur"] },
      { slug: "evening-and-goodbye", title: "Evening and goodbye", description: "Ways to end a day or a conversation.", ids: ["masaa-khayr", "tusbih", "maa-salaama", "ilaa-liqaa"] },
      { slug: "how-are-you", title: "How are you?", description: "Ask after someone, answer back and welcome a guest.", ids: ["kayfa-haaluka", "ana-bikhayr", "ahlan", "ahlan-wa-sahlan", "shukran-jaziilan"] },
      { slug: "your-name", title: "Your name", description: "Ask politely and say who you are.", ids: ["min-fadlika", "maa-ismuka", "ismii-ahmad"] },
    ],
  },
  numbers: {
    slug: "numbers",
    title: "Numbers",
    description: "Count from zero to ten.",
    stage: 0,
    lessons: [
      { slug: "one-to-four", title: "One to four", description: "The first four numbers.", ids: ["waahid", "ithnaan", "thalaatha", "arbaa"] },
      { slug: "five-to-eight", title: "Five to eight", description: "Keep counting.", ids: ["khamsa", "sitta", "sabaa", "thamaaniya"] },
      { slug: "nine-ten-zero", title: "Nine, ten and zero", description: "Finish the count.", ids: ["tisaa", "ashara", "sifr"] },
    ],
  },
  family: {
    slug: "family",
    title: "Family and people",
    description: "Talk about the people around you.",
    stage: 2,
    lessons: [
      { slug: "parents-and-siblings", title: "Parents and siblings", description: "Mother, father, brother, sister.", ids: ["umm", "ab", "akh", "ukht"] },
      { slug: "children-and-grandparents", title: "Children and grandparents", description: "Son, daughter and the older generation.", ids: ["ibn", "ibna", "jadd", "jadda"] },
      { slug: "people", title: "People", description: "Boy, girl, man and child.", ids: ["walad", "bint", "rajul", "tifl"] },
      { slug: "friends-and-family", title: "Friends and family", description: "Friend, family and student.", ids: ["sadiiq", "usra", "taalib"] },
    ],
  },
  food: {
    slug: "food",
    title: "Food and drink",
    description: "Name what you eat and drink.",
    stage: 3,
    lessons: [
      { slug: "breakfast", title: "Breakfast", description: "Bread, milk, coffee and tea.", ids: ["khubz", "haliib", "qahwa", "shaay"] },
      { slug: "drinks-and-basics", title: "Drinks and basics", description: "Water, juice, sugar, salt and food.", ids: ["maa", "asiir", "sukkar", "milh", "taam"] },
      { slug: "main-dishes", title: "Main dishes", description: "Meat, fish, chicken and rice.", ids: ["lahm", "samak", "dajaaj", "aruzz"] },
      { slug: "pantry", title: "Pantry", description: "Eggs, cheese, butter, honey and oil.", ids: ["bayd", "jubn", "zubda", "asal", "zayt"] },
      { slug: "fruit", title: "Fruit", description: "Apple, banana, orange, dates, grapes and lemon.", ids: ["tuffaah", "mawz", "burtuqaal", "tamr", "inab", "laymuun", "faakiha"] },
    ],
  },
  questions: {
    slug: "questions",
    title: "Questions",
    description: "Ask who, what, where and how much.",
    stage: 3,
    lessons: [
      { slug: "what-who-where", title: "What, who, where, when", description: "The four basic question words.", ids: ["maa-what", "man", "ayna", "mataa"] },
      { slug: "how-why-how-many", title: "How, why, how many", description: "More question words.", ids: ["kayfa", "limaadhaa", "kam", "hal"] },
      { slug: "this-and-here", title: "This, here and there", description: "Point at things.", ids: ["hadhaa", "hadhihi", "hunaa", "hunaaka"] },
      { slug: "you-and-me", title: "You and me", description: "I, you and two short questions.", ids: ["anaa", "anta", "hal-taalib", "min-ayna"] },
      { slug: "asking-around", title: "Asking around", description: "Ask what something is, where it is and what it costs.", ids: ["maa-hadhaa", "kam-hadhaa", "ayna-madrasa", "ayna-matam"] },
    ],
  },
  verbs: {
    slug: "verbs",
    title: "Verbs",
    description: "Everyday actions, mostly in the past tense.",
    stage: 4,
    lessons: [
      { slug: "going-eating-drinking", title: "Going, eating, drinking", description: "Went, ate, drank, sat.", ids: ["dhahaba", "akala", "shariba", "jalasa"] },
      { slug: "sleeping-working", title: "Sleeping and working", description: "Slept, worked, heard, understood.", ids: ["naama", "amila", "samia", "fahima"] },
      { slug: "doors-and-movement", title: "Doors and movement", description: "Opened, closed, entered, went out.", ids: ["fataha", "aghlaqa", "dakhala", "kharaja"] },
      { slug: "trips", title: "Trips", description: "Arrived, returned, travelled, played.", ids: ["wasala", "rajaa", "saafara", "laiba"] },
      { slug: "more-actions", title: "More actions", description: "Cooked, knew, drinks and studied.", ids: ["tabakha", "arafa", "yashrabu", "darasa"] },
    ],
  },
  time: {
    slug: "time",
    title: "Days and time",
    description: "Name the days and talk about when.",
    stage: 5,
    lessons: [
      { slug: "start-of-week", title: "Sunday to Wednesday", description: "The first four days of the week.", ids: ["ahad", "ithnayn", "thulaathaa", "arbiaa"] },
      { slug: "end-of-week", title: "Thursday to Saturday", description: "The rest of the week.", ids: ["khamiis", "jumua", "sabt"] },
      { slug: "day-and-night", title: "Day and night", description: "Day, night, morning, evening.", ids: ["yawm", "layl", "sabaah", "masaa"] },
      { slug: "today-and-tomorrow", title: "Today and tomorrow", description: "Today, tomorrow, yesterday, time.", ids: ["alyawm", "ghadan", "ams", "waqt"] },
      { slug: "hour-week-year", title: "Hour, week, month, year", description: "Longer stretches of time.", ids: ["saaa", "usbuu", "shahr", "sana"] },
    ],
  },
  places: {
    slug: "places",
    title: "Places",
    description: "Find your way around town.",
    stage: 6,
    lessons: [
      { slug: "around-town", title: "Around town", description: "Mosque, market, restaurant, airport.", ids: ["masjid", "suuq", "matam", "mataar"] },
      { slug: "city-life", title: "City life", description: "Hospital, university, city, village.", ids: ["mustashfaa", "jaamia", "madiina", "qarya"] },
      { slug: "streets-and-stays", title: "Streets and stays", description: "Street, garden, library, hotel.", ids: ["shaarii", "hadiiqa", "maktaba", "funduq"] },
      { slug: "at-home", title: "At home and at work", description: "Room, kitchen, house, office.", ids: ["ghurfa", "matbakh", "bayt", "maktab"] },
    ],
  },
  world: {
    slug: "world",
    title: "Things and nature",
    description: "Objects, animals and the world outside.",
    stage: 7,
    lessons: [
      { slug: "gadgets", title: "Gadgets", description: "Car, phone, computer, key.", ids: ["sayyaara", "haatif", "haasuub", "miftaah"] },
      { slug: "furniture", title: "Furniture", description: "Table, chair, window, door.", ids: ["taawila", "kursii", "naafidha", "baab"] },
      { slug: "animals", title: "Animals and flowers", description: "Dog, cat, horse, rose.", ids: ["kalb", "qitta", "hisaan", "warda"] },
      { slug: "sky", title: "The sky", description: "Sun, moon, star, sky.", ids: ["shams", "qamar", "najm", "samaa"] },
      { slug: "land-and-water", title: "Land and water", description: "Sea, river, mountain, tree.", ids: ["bahr", "nahr", "jabal", "shajara"] },
    ],
  },
  describing: {
    slug: "describing",
    title: "Describing",
    description: "Say what things are like.",
    stage: 8,
    lessons: [
      { slug: "looks", title: "Looks", description: "Beautiful, new, old, tall.", ids: ["jamiil", "jadiid", "qadiim", "tawiil"] },
      { slug: "size-and-speed", title: "Size, speed, difficulty", description: "Short, fast, easy, difficult.", ids: ["qasiir", "sariia", "sahl", "saab"] },
      { slug: "taste-and-temperature", title: "Taste and temperature", description: "Hot, cold, sweet, good.", ids: ["haar", "baarid", "hulw", "jayyid"] },
      { slug: "feelings-and-amounts", title: "Feelings and amounts", description: "Happy, sad, a lot, a little.", ids: ["saiid", "haziin", "kathiir", "qaliil"] },
      { slug: "colors-one", title: "Colors", description: "White, black, red.", ids: ["abyad", "aswad", "ahmar"] },
      { slug: "colors-two", title: "More colors", description: "Blue, green, yellow.", ids: ["azraq", "akhdar", "asfar"] },
    ],
  },
  sentences: {
    slug: "sentences",
    title: "Sentences",
    description: "Put words together.",
    stage: 9,
    lessons: [
      { slug: "about-me", title: "About me", description: "Say who you are and what you like.", ids: ["anaa-taalib", "laa-afham", "uhibb-qahwa", "ashrab-maa"] },
      { slug: "wants-and-goes", title: "Wants and goes", description: "Say what you want and where you go, and talk about your book and a new car.", ids: ["adhhab-madrasa", "uriid-qahwa", "kitaabii", "sayyaara-jadiida"] },
      { slug: "today-and-tomorrow-phrases", title: "Days and a big house", description: "Talk about the days, a big house and a useful lesson.", ids: ["alyawm-jumua", "ghadan-ahad", "big-house", "useful-lesson"] },
      { slug: "where-and-when", title: "Where and when", description: "In, to and under.", ids: ["to-school", "in-garden", "in-morning", "under-tree"] },
      { slug: "short-stories", title: "Short stories", description: "Read, write and go.", ids: ["read-book", "student-wrote", "boy-went"] },
    ],
  },
};

const ORDER = [
  "greetings",
  "numbers",
  "letters-i",
  "family",
  "letters-ii",
  "food",
  "connected-letters",
  "questions",
  "short-vowels",
  "verbs",
  "sukun-shadda",
  "time",
  "long-vowels",
  "places",
  "reading-words",
  "world",
  "advanced-marks",
  "heavy-letters",
  "describing",
  "reduced-vowels",
  "sentences",
  "challenges",
];

export function buildCourse(scriptUnits: UnitDef[]): UnitDef[] {
  const scriptBySlug = new Map(scriptUnits.map((unit) => [unit.slug, unit]));
  const units = ORDER.map((slug) => {
    const script = scriptBySlug.get(slug);
    if (script) return script;
    const plan = PLANS[slug];
    if (!plan) throw new Error(`No unit for ${slug}`);
    return buildUnit(plan);
  });
  if (units.length !== scriptUnits.length + Object.keys(PLANS).length) {
    throw new Error("Course order does not cover every unit");
  }
  return units;
}
