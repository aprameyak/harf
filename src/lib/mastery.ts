export function nextMasteryUpdate(opts: {
    mastery: number;
    correct: boolean;
    easeFactor: number;
    intervalDays: number;
    streak: number;
}) {
    let { mastery, easeFactor, intervalDays, streak } = opts;
    const now = new Date();
    if (opts.correct) {
        streak += 1;
        mastery = Math.min(1, mastery + (mastery < 0.3 ? 0.2 : 0.12));
        easeFactor = Math.min(3.0, easeFactor + 0.05);
        if (intervalDays < 1)
            intervalDays = 1;
        else
            intervalDays = Math.round(intervalDays * easeFactor * 10) / 10;
    }
    else {
        streak = 0;
        mastery = Math.max(0, mastery - 0.18);
        easeFactor = Math.max(1.3, easeFactor - 0.2);
        intervalDays = 0.25;
    }
    const nextReviewAt = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);
    return { mastery, easeFactor, intervalDays, streak, nextReviewAt, lastSeenAt: now };
}
