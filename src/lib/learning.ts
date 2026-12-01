import { prisma } from "@/lib/db";
import { levelFromXp, todayKey } from "@/lib/utils";
import { nextMasteryUpdate } from "@/lib/mastery";
import { Prisma } from "@prisma/client";
export async function trackEvent(event: string, userId: string | null | undefined, payload?: Record<string, unknown>, db: Prisma.TransactionClient = prisma) {
    await db.analyticsEvent.create({
        data: {
            event,
            userId: userId ?? null,
            payload: payload ? JSON.stringify(payload) : null,
        },
    });
    pruneOldEvents();
}
const DAY_MS = 24 * 60 * 60 * 1000;
const EVENT_RETENTION_MS = 90 * DAY_MS;
const pruneState = globalThis as unknown as {
    __harfEventsPrunedAt?: number;
};
function pruneOldEvents() {
    const now = Date.now();
    if (pruneState.__harfEventsPrunedAt && now - pruneState.__harfEventsPrunedAt < DAY_MS)
        return;
    pruneState.__harfEventsPrunedAt = now;
    void prisma.analyticsEvent
        .deleteMany({ where: { createdAt: { lt: new Date(now - EVENT_RETENTION_MS) } } })
        .catch(() => undefined);
}
export async function applyExerciseResult(opts: {
    userId: string;
    exerciseId: string;
    conceptIds: string[];
    correct: boolean;
    userAnswer: string;
    expectedAnswer?: string;
    timeMs?: number;
    confusedConceptKey?: string;
}) {
    const { userId, exerciseId, conceptIds, correct, userAnswer, expectedAnswer, timeMs, } = opts;
    await prisma.exerciseAttempt.create({
        data: {
            userId,
            exerciseId,
            correct,
            userAnswer,
            expectedAnswer,
            timeMs,
        },
    });
    await trackEvent(correct ? "exercise_answered" : "exercise_incorrect", userId, {
        exerciseId,
        correct,
        conceptIds,
    });
    for (const conceptId of conceptIds) {
        const existing = await prisma.userConceptMastery.findUnique({
            where: { userId_conceptId: { userId, conceptId } },
        });
        const base = existing ?? {
            mastery: 0,
            easeFactor: 2.5,
            intervalDays: 0,
            streak: 0,
            exposures: 0,
            correctCount: 0,
            incorrectCount: 0,
            confusedWith: null as string | null,
        };
        const updated = nextMasteryUpdate({
            mastery: base.mastery,
            correct,
            easeFactor: base.easeFactor,
            intervalDays: base.intervalDays,
            streak: base.streak,
        });
        let confusedWith = base.confusedWith
            ? (JSON.parse(base.confusedWith) as string[])
            : [];
        if (!correct && opts.confusedConceptKey) {
            confusedWith = [...new Set([...confusedWith, opts.confusedConceptKey])].slice(-8);
        }
        const wasMastered = base.mastery >= 0.8;
        const nowMastered = updated.mastery >= 0.8;
        await prisma.userConceptMastery.upsert({
            where: { userId_conceptId: { userId, conceptId } },
            create: {
                userId,
                conceptId,
                mastery: updated.mastery,
                easeFactor: updated.easeFactor,
                intervalDays: updated.intervalDays,
                streak: updated.streak,
                nextReviewAt: updated.nextReviewAt,
                lastSeenAt: updated.lastSeenAt,
                exposures: 1,
                correctCount: correct ? 1 : 0,
                incorrectCount: correct ? 0 : 1,
                confusedWith: confusedWith.length ? JSON.stringify(confusedWith) : null,
            },
            update: {
                mastery: updated.mastery,
                easeFactor: updated.easeFactor,
                intervalDays: updated.intervalDays,
                streak: updated.streak,
                nextReviewAt: updated.nextReviewAt,
                lastSeenAt: updated.lastSeenAt,
                exposures: { increment: 1 },
                correctCount: correct ? { increment: 1 } : undefined,
                incorrectCount: correct ? undefined : { increment: 1 },
                confusedWith: confusedWith.length ? JSON.stringify(confusedWith) : null,
            },
        });
        if (!correct || updated.mastery < 0.8) {
            await prisma.reviewQueueItem.upsert({
                where: { userId_conceptId: { userId, conceptId } },
                create: {
                    userId,
                    conceptId,
                    priority: correct ? 1 : 3,
                    reason: correct ? "spaced" : "mistake",
                    dueAt: updated.nextReviewAt,
                },
                update: {
                    priority: correct ? 1 : 3,
                    reason: correct ? "spaced" : "mistake",
                    dueAt: updated.nextReviewAt,
                },
            });
        }
        else {
            await prisma.reviewQueueItem.deleteMany({
                where: { userId, conceptId },
            });
        }
        if (!wasMastered && nowMastered) {
            await trackEvent("concept_mastered", userId, { conceptId });
        }
    }
}
export async function awardXp(userId: string, amount: number, db: Prisma.TransactionClient = prisma) {
    const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
    const today = todayKey();
    if (user.lastActiveDate !== today) {
        const yesterday = todayKey(new Date(Date.now() - 86400000));
        const currentStreak = user.lastActiveDate === yesterday ? user.currentStreak + 1 : 1;
        const claimed = await db.user.updateMany({
            where: { id: userId, lastActiveDate: user.lastActiveDate },
            data: {
                lastActiveDate: today,
                dailyXpEarned: 0,
                currentStreak,
                longestStreak: Math.max(user.longestStreak, currentStreak),
            },
        });
        if (claimed.count === 1 && user.lastActiveDate === yesterday) {
            await trackEvent("streak_extended", userId, { streak: currentStreak }, db);
        }
    }
    const updated = await db.user.update({
        where: { id: userId },
        data: {
            xp: { increment: amount },
            dailyXpEarned: { increment: amount },
        },
    });
    const level = levelFromXp(updated.xp);
    await db.user.updateMany({
        where: { id: userId, level: { lt: level } },
        data: { level },
    });
    if (updated.currentStreak >= 7) {
        await unlockAchievement(userId, "streak_7", db);
    }
    return db.user.findUniqueOrThrow({ where: { id: userId } });
}
export async function unlockAchievement(userId: string, key: string, db: Prisma.TransactionClient = prisma) {
    const achievement = await db.achievement.findUnique({ where: { key } });
    if (!achievement)
        return null;
    const existing = await db.userAchievement.findUnique({
        where: {
            userId_achievementId: { userId, achievementId: achievement.id },
        },
    });
    if (existing)
        return null;
    const inserted = await db.$executeRaw`INSERT INTO "UserAchievement" ("id", "userId", "achievementId") VALUES (${crypto.randomUUID()}, ${userId}, ${achievement.id}) ON CONFLICT ("userId", "achievementId") DO NOTHING`;
    if (inserted === 0)
        return null;
    await awardXp(userId, achievement.xpReward, db);
    return achievement;
}
export async function unlockLesson(userId: string, lessonId: string, db: Prisma.TransactionClient = prisma) {
    await db.userLessonProgress.upsert({
        where: { userId_lessonId: { userId, lessonId } },
        create: { userId, lessonId, status: "available" },
        update: {},
    });
    await db.userLessonProgress.updateMany({
        where: { userId, lessonId, status: "locked" },
        data: { status: "available" },
    });
}
export async function completeLesson(opts: {
    userId: string;
    lessonId: string;
    accuracy: number;
    perfect: boolean;
}) {
    for (let attempt = 0;; attempt++) {
        try {
            return await prisma.$transaction((tx) => completeLessonIn(tx, opts), { maxWait: 15000, timeout: 30000 });
        }
        catch (error) {
            const retryable = error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P1008" || error.code === "P2028");
            if (!retryable || attempt >= 1)
                throw error;
        }
    }
}
async function completeLessonIn(db: Prisma.TransactionClient, opts: {
    userId: string;
    lessonId: string;
    accuracy: number;
    perfect: boolean;
}) {
    const lesson = await db.lesson.findUniqueOrThrow({
        where: { id: opts.lessonId },
        include: { unit: { include: { lessons: { orderBy: { order: "asc" } } } } },
    });
    const xp = Math.round(lesson.xpReward * (0.6 + 0.4 * opts.accuracy) + (opts.perfect ? 10 : 0));
    const now = new Date();
    const claimed = await db.userLessonProgress.updateMany({
        where: {
            userId: opts.userId,
            lessonId: opts.lessonId,
            status: { not: "completed" },
        },
        data: {
            status: "completed",
            accuracy: opts.accuracy,
            score: opts.accuracy,
            xpEarned: xp,
            perfect: opts.perfect || undefined,
            completedAt: now,
            attempts: { increment: 1 },
        },
    });
    if (claimed.count === 0) {
        const existing = await db.userLessonProgress.findUnique({
            where: { userId_lessonId: { userId: opts.userId, lessonId: opts.lessonId } },
            select: { id: true },
        });
        if (existing)
            return { xp: 0, replay: true };
        await db.userLessonProgress.create({
            data: {
                userId: opts.userId,
                lessonId: opts.lessonId,
                status: "completed",
                accuracy: opts.accuracy,
                score: opts.accuracy,
                xpEarned: xp,
                perfect: opts.perfect,
                startedAt: now,
                completedAt: now,
                attempts: 1,
            },
        });
    }
    const lessons = lesson.unit.lessons.filter((l) => l.published);
    const idx = lessons.findIndex((l) => l.id === lesson.id);
    const next = lessons[idx + 1];
    if (next) {
        await unlockLesson(opts.userId, next.id, db);
    }
    else {
        const nextUnit = await db.unit.findFirst({
            where: {
                courseId: lesson.unit.courseId,
                order: { gt: lesson.unit.order },
                published: true,
            },
            orderBy: { order: "asc" },
            include: { lessons: { where: { published: true }, orderBy: { order: "asc" }, take: 1 } },
        });
        if (nextUnit?.lessons[0]) {
            await unlockLesson(opts.userId, nextUnit.lessons[0].id, db);
        }
    }
    await awardXp(opts.userId, xp, db);
    await trackEvent("lesson_completed", opts.userId, {
        lessonId: opts.lessonId,
        accuracy: opts.accuracy,
        perfect: opts.perfect,
        xp,
    }, db);
    if (opts.perfect)
        await unlockAchievement(opts.userId, "perfect_lesson", db);
    const masteredLetters = await db.userConceptMastery.count({
        where: {
            userId: opts.userId,
            mastery: { gte: 0.8 },
            concept: { kind: "letter" },
        },
    });
    if (masteredLetters >= 1)
        await unlockAchievement(opts.userId, "first_letter", db);
    if (masteredLetters >= 10)
        await unlockAchievement(opts.userId, "ten_letters", db);
    if (masteredLetters >= 28)
        await unlockAchievement(opts.userId, "alphabet_master", db);
    return { xp, replay: false };
}
export async function ensurePathUnlocked(userId: string) {
    const firstLesson = await prisma.lesson.findFirst({
        where: { published: true, unit: { published: true, order: 0 } },
        orderBy: [{ unit: { order: "asc" } }, { order: "asc" }],
    });
    if (!firstLesson)
        return;
    await prisma.userLessonProgress.upsert({
        where: { userId_lessonId: { userId, lessonId: firstLesson.id } },
        create: { userId, lessonId: firstLesson.id, status: "available" },
        update: {},
    });
}
export async function assertLessonPlayable(userId: string, lessonId: string) {
    const lesson = await prisma.lesson.findUnique({
        where: { id: lessonId },
        include: { unit: true },
    });
    if (!lesson || !lesson.published || !lesson.unit.published) {
        throw new Error("Lesson not available");
    }
    const progress = await prisma.userLessonProgress.findUnique({
        where: { userId_lessonId: { userId, lessonId } },
    });
    if (progress &&
        (progress.status === "available" ||
            progress.status === "in_progress" ||
            progress.status === "completed")) {
        return;
    }
    const firstLesson = await prisma.lesson.findFirst({
        where: { published: true, unit: { published: true } },
        orderBy: [{ unit: { order: "asc" } }, { order: "asc" }],
    });
    if (firstLesson?.id === lessonId) {
        await ensurePathUnlocked(userId);
        return;
    }
    throw new Error("Lesson locked");
}
export const WEAK_MASTERY = 0.8;
const playable = {
    AND: [
        { arabic: { not: null } },
        { arabic: { not: "" } },
        { latin: { not: null } },
        { latin: { not: "" } },
    ],
};
export const REVIEW_SESSION_SIZE = 8;
export async function getReviewConcepts(userId: string) {
    const [due, weak] = await Promise.all([
        prisma.reviewQueueItem.findMany({
            where: { userId, dueAt: { lte: new Date() }, concept: playable },
            include: { concept: true },
            orderBy: [{ priority: "desc" }, { dueAt: "asc" }],
        }),
        prisma.userConceptMastery.findMany({
            where: {
                userId,
                mastery: { lt: WEAK_MASTERY },
                exposures: { gt: 0 },
                incorrectCount: { gt: 0 },
                concept: playable,
            },
            include: { concept: true },
            orderBy: { mastery: "asc" },
        }),
    ]);
    const seen = new Set<string>();
    const concepts = [];
    for (const concept of [...due.map((d) => d.concept), ...weak.map((w) => w.concept)]) {
        if (seen.has(concept.id))
            continue;
        seen.add(concept.id);
        concepts.push(concept);
    }
    return concepts;
}
export async function getReviewDueCount(userId: string) {
    return Math.min((await getReviewConcepts(userId)).length, REVIEW_SESSION_SIZE);
}
export const REVIEW_MIN_ANSWERS = 5;
const REVIEW_DAILY_REWARDS = 3;
export async function claimReviewReward(userId: string) {
    const user = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { lastReviewRewardAt: true },
    });
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const last = user.lastReviewRewardAt;
    const since = last && last > hourAgo ? last : hourAgo;
    const events = await prisma.analyticsEvent.findMany({
        where: {
            userId,
            createdAt: { gt: since },
            event: { in: ["exercise_answered", "exercise_incorrect"] },
            payload: { contains: '"review":true' },
        },
        select: { payload: true },
        take: 500,
    });
    const concepts = new Set<string>();
    for (const event of events) {
        try {
            const conceptId = (JSON.parse(event.payload ?? "{}") as { conceptId?: string }).conceptId;
            if (conceptId)
                concepts.add(conceptId);
        }
        catch {
            continue;
        }
    }
    const answered = concepts.size;
    const rewardedToday = await prisma.analyticsEvent.count({
        where: {
            userId,
            event: "review_completed",
            createdAt: { gte: new Date(`${todayKey()}T00:00:00.000Z`) },
            payload: { contains: '"rewarded":true' },
        },
    });
    let xp = 0;
    let reason: "short" | "daily" | "busy" | null = null;
    if (answered < REVIEW_MIN_ANSWERS)
        reason = "short";
    else if (rewardedToday >= REVIEW_DAILY_REWARDS)
        reason = "daily";
    if (!reason) {
        const claimed = await prisma.user.updateMany({
            where: { id: userId, lastReviewRewardAt: last },
            data: { lastReviewRewardAt: new Date() },
        });
        if (claimed.count === 1) {
            xp = 10;
            await awardXp(userId, xp);
        }
        else {
            reason = "busy";
        }
    }
    await trackEvent("review_completed", userId, { xp, answered, rewarded: xp > 0 });
    return { xp, answered, needed: REVIEW_MIN_ANSWERS, reason };
}
