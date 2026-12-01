"use client";
import { useState } from "react";
import { ArabicText, ChoiceButton, FeedbackBanner, ProgressBar } from "@/components/ui";
import { TOPICS, VOCABULARY, areSimilar, type VocabEntry } from "@/lib/vocabulary";
import { normalizeAnswer, validateAnswer } from "@/lib/transliteration/engine";
import { cn } from "@/lib/utils";
type Mode = "pick" | "reverse" | "type";
type Content = "words" | "phrases" | "both";
type Question = {
    entry: VocabEntry;
    mode: Mode;
    options: string[];
};
const MODES: {
    value: Mode;
    label: string;
    hint: string;
}[] = [
    { value: "pick", label: "Pick the meaning", hint: "See the sounds, choose the English" },
    { value: "reverse", label: "Pick the sounds", hint: "See the English, choose the sounds" },
    { value: "type", label: "Type the sounds", hint: "See the English, type the sounds" },
];
const CONTENT: {
    value: Content;
    label: string;
}[] = [
    { value: "words", label: "Words" },
    { value: "phrases", label: "Phrases" },
    { value: "both", label: "Both" },
];
function shuffle<T>(items: T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
function topicsFor(content: Content) {
    return TOPICS.filter((t) => poolFor(content, "all").some((e) => e.topic === t.id));
}
function poolFor(content: Content, topic: string): VocabEntry[] {
    const byKind = content === "both"
        ? VOCABULARY
        : VOCABULARY.filter((e) => e.kind === (content === "words" ? "word" : "phrase"));
    return topic === "all" ? byKind : byKind.filter((e) => e.topic === topic);
}
function lengthsFor(pool: VocabEntry[]): number[] {
    return [...[10, 20].filter((n) => n < pool.length), 0];
}
function buildQuestions(entries: VocabEntry[], modes: Mode[]): Question[] {
    return shuffle(entries).map((entry) => {
        const mode = modes[Math.floor(Math.random() * modes.length)];
        const sounds = new Set([normalizeAnswer(entry.latin)]);
        const meanings = new Set([normalizeAnswer(entry.meaning)]);
        const wrong: VocabEntry[] = [];
        for (const other of shuffle(VOCABULARY)) {
            if (wrong.length === 3)
                break;
            if (other.id === entry.id || other.kind !== entry.kind || areSimilar(entry.id, other.id))
                continue;
            const sound = normalizeAnswer(other.latin);
            const meaning = normalizeAnswer(other.meaning);
            if (sounds.has(sound) || meanings.has(meaning))
                continue;
            sounds.add(sound);
            meanings.add(meaning);
            wrong.push(other);
        }
        const options = mode === "pick"
            ? shuffle([entry, ...wrong]).map((e) => e.meaning)
            : mode === "reverse"
                ? shuffle([entry, ...wrong]).map((e) => e.latin)
                : [];
        return { entry, mode, options };
    });
}
export function PracticeSession() {
    const [phase, setPhase] = useState<"setup" | "play" | "done">("setup");
    const [modes, setModes] = useState<Mode[]>(["pick", "reverse", "type"]);
    const [content, setContent] = useState<Content>("words");
    const [topic, setTopic] = useState("all");
    const [length, setLength] = useState(10);
    const [questions, setQuestions] = useState<Question[]>([]);
    const [index, setIndex] = useState(0);
    const [chosen, setChosen] = useState<string | null>(null);
    const [typed, setTyped] = useState("");
    const [answered, setAnswered] = useState<boolean | null>(null);
    const [hint, setHint] = useState<string | null>(null);
    const [score, setScore] = useState(0);
    const [streak, setStreak] = useState(0);
    const [bestStreak, setBestStreak] = useState(0);
    const [missed, setMissed] = useState<VocabEntry[]>([]);
    function start(entries: VocabEntry[]) {
        setQuestions(buildQuestions(entries, modes));
        setIndex(0);
        setChosen(null);
        setTyped("");
        setAnswered(null);
        setHint(null);
        setScore(0);
        setStreak(0);
        setBestStreak(0);
        setMissed([]);
        setPhase("play");
    }
    function startFresh() {
        const active = topicsFor(content).some((t) => t.id === topic) ? topic : "all";
        const pool = poolFor(content, active);
        const count = lengthsFor(pool).includes(length) && length !== 0 ? length : pool.length;
        start(shuffle(pool).slice(0, count));
    }
    function toggleMode(mode: Mode) {
        setModes((current) => current.includes(mode) ? current.filter((m) => m !== mode) : [...current, mode]);
    }
    function record(correct: boolean, entry: VocabEntry) {
        setAnswered(correct);
        if (correct) {
            const next = streak + 1;
            setScore((s) => s + 1);
            setStreak(next);
            setBestStreak((b) => Math.max(b, next));
        }
        else {
            setStreak(0);
            setMissed((list) => list.some((e) => e.id === entry.id) ? list : [...list, entry]);
        }
    }
    function choose(option: string) {
        if (answered !== null)
            return;
        const q = questions[index];
        const expected = q.mode === "pick" ? q.entry.meaning : q.entry.latin;
        setChosen(option);
        record(option === expected, q.entry);
    }
    function submitTyped() {
        if (answered !== null || !typed.trim())
            return;
        const q = questions[index];
        const result = validateAnswer(null, typed, [q.entry.latin, ...q.entry.alts]);
        setHint(result.hint ?? null);
        record(result.correct, q.entry);
    }
    function next() {
        if (index + 1 >= questions.length) {
            setPhase("done");
            return;
        }
        setIndex(index + 1);
        setChosen(null);
        setTyped("");
        setAnswered(null);
        setHint(null);
    }
    if (phase === "setup") {
        const topics = topicsFor(content);
        const activeTopic = topics.some((t) => t.id === topic) ? topic : "all";
        const pool = poolFor(content, activeTopic);
        const lengths = lengthsFor(pool);
        const activeLength = lengths.includes(length) ? length : 0;
        return (<div className="surface mt-6 rounded-3xl p-6">
        <h2 className="font-semibold">Modes</h2>
        <div className="mt-3 space-y-2">
          {MODES.map((m) => (<ToggleRow key={m.value} active={modes.includes(m.value)} onClick={() => toggleMode(m.value)} title={m.label} hint={m.hint}/>))}
        </div>
        <h2 className="mt-6 font-semibold">Practice with</h2>
        <div className="mt-3 flex gap-2">
          {CONTENT.map((c) => (<ToggleButton key={c.value} active={content === c.value} onClick={() => setContent(c.value)}>
              {c.label}
            </ToggleButton>))}
        </div>
        <h2 className="mt-6 font-semibold">Topic</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <ToggleButton active={activeTopic === "all"} onClick={() => setTopic("all")}>
            All
          </ToggleButton>
          {topics.map((t) => (<ToggleButton key={t.id} active={activeTopic === t.id} onClick={() => setTopic(t.id)}>
              {t.label}
            </ToggleButton>))}
        </div>
        <h2 className="mt-6 font-semibold">Questions</h2>
        <div className="mt-3 flex gap-2">
          {lengths.map((n) => (<ToggleButton key={n} active={activeLength === n} onClick={() => setLength(n)}>
              {n === 0 ? `All ${pool.length}` : n}
            </ToggleButton>))}
        </div>
        <button type="button" className="btn btn-primary focus-ring mt-8 w-full" disabled={modes.length === 0} onClick={startFresh}>
          Start practice
        </button>
        <p className="mt-3 text-center text-xs text-ink-muted">
          Practice doesn&apos;t change your XP or review queue.
        </p>
      </div>);
    }
    if (phase === "done") {
        const total = questions.length;
        return (<div className="surface mt-6 rounded-3xl p-6">
        <p className="text-center text-sm font-medium text-teal">Session complete</p>
        <p className="mt-2 text-center text-4xl font-bold">
          {score}/{total}
        </p>
        <p className="mt-1 text-center text-ink-muted">
          {Math.round((score / total) * 100)}% correct · best streak {bestStreak}
        </p>
        {missed.length > 0 && (<div className="mt-6">
            <h2 className="font-semibold">To work on</h2>
            <ul className="mt-3 space-y-2">
              {missed.map((e) => (<li key={e.id} className="flex items-center justify-between gap-3 rounded-xl bg-black/[0.03] px-3 py-2">
                  <div>
                    <p className="font-medium">{e.latin}</p>
                    <p className="text-sm text-ink-muted">{e.meaning}</p>
                  </div>
                  <span lang="ar" dir="rtl" className="arabic text-xl text-ink-muted">
                    {e.arabic}
                  </span>
                </li>))}
            </ul>
          </div>)}
        <div className="mt-8 space-y-3">
          {missed.length > 0 && (<button type="button" className="btn btn-primary focus-ring w-full" onClick={() => start(missed)}>
              Practice missed
            </button>)}
          <button type="button" className={cn("btn focus-ring w-full", missed.length > 0 ? "btn-secondary" : "btn-primary")} onClick={() => setPhase("setup")}>
            New session
          </button>
        </div>
      </div>);
    }
    const q = questions[index];
    const expected = q.mode === "pick" ? q.entry.meaning : q.entry.latin;
    const prompt = q.mode === "pick" ? q.entry.latin : q.entry.meaning;
    const question = q.mode === "pick" ? "What does this mean?" : q.mode === "reverse" ? "Which one sounds like this?" : "How is this said?";
    return (<div className="mt-6">
      <div className="flex items-center justify-between text-sm text-ink-muted">
        <span>
          {index + 1} of {questions.length}
        </span>
        <span>
          {score} correct{streak > 1 ? ` · ${streak} in a row` : ""}
        </span>
      </div>
      <div className="mt-2">
        <ProgressBar value={index / questions.length} label="Practice progress"/>
      </div>
      <div className="surface mt-6 rounded-3xl p-6 text-center">
        <p className="text-sm text-ink-muted">{question}</p>
        <p className="mt-3 text-3xl font-bold">{prompt}</p>
        {q.mode !== "reverse" && (<ArabicText size="md" className="mt-3 text-ink-muted">
            {q.entry.arabic}
          </ArabicText>)}
      </div>
      {q.mode === "type" ? (<form className="mt-4" onSubmit={(e) => {
                e.preventDefault();
                submitTyped();
            }}>
          <input key={index} autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} readOnly={answered !== null} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-label="Your answer" placeholder="Type the sounds" className={cn("focus-ring w-full rounded-2xl border bg-white px-4 py-4 text-center text-lg font-semibold", answered === null && "border-black/10", answered === true && "border-success bg-[var(--success-soft)]", answered === false && "border-error bg-[var(--error-soft)]")}/>
          {answered === null && (<button type="submit" className="btn btn-primary focus-ring mt-4 w-full" disabled={!typed.trim()}>
              Check
            </button>)}
        </form>) : (<div className="mt-4 grid gap-3">
          {q.options.map((option) => (<ChoiceButton key={option} onClick={() => choose(option)} disabled={answered !== null} state={answered === null
                    ? "idle"
                    : option === expected
                        ? "correct"
                        : option === chosen
                            ? "incorrect"
                            : "idle"}>
              {option}
            </ChoiceButton>))}
        </div>)}
      {answered !== null && (<div className="mt-4 space-y-4">
          <FeedbackBanner correct={answered} explanation={hint && !answered ? `${hint} ${q.entry.latin} · ${q.entry.meaning}` : `${q.entry.latin} · ${q.entry.meaning}`}/>
          <button type="button" autoFocus className="btn btn-primary focus-ring w-full" onClick={next}>
            {index + 1 >= questions.length ? "See results" : "Next"}
          </button>
        </div>)}
    </div>);
}
function ToggleRow({ active, onClick, title, hint, }: {
    active: boolean;
    onClick: () => void;
    title: string;
    hint: string;
}) {
    return (<button type="button" onClick={onClick} aria-pressed={active} className={cn("focus-ring w-full rounded-2xl border px-4 py-3 text-left transition", active ? "border-teal bg-teal-soft text-teal-deep" : "border-black/10 bg-white hover:border-teal/40")}>
      <span className="block font-semibold">{title}</span>
      <span className="block text-sm opacity-80">{hint}</span>
    </button>);
}
function ToggleButton({ active, onClick, children, }: {
    active: boolean;
    onClick: () => void;
    children: React.ReactNode;
}) {
    return (<button type="button" onClick={onClick} aria-pressed={active} className={cn("focus-ring min-h-12 flex-1 rounded-2xl border px-3 py-2 font-semibold transition", active ? "border-teal bg-teal-soft text-teal-deep" : "border-black/10 bg-white hover:border-teal/40")}>
      {children}
    </button>);
}
