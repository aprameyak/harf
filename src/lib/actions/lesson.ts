"use server";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { applyExerciseResult, completeLesson, trackEvent, ensurePathUnlocked, assertLessonPlayable, } from "@/lib/learning";
import { reviewLabel, sameAnswer, validateAnswer } from "@/lib/transliteration/engine";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { headers } from "next/headers";
import { Prisma } from "@prisma/client";
import { allow, sourceKey } from "@/lib/rate-limit";
function parseJsonArray(value: string | null | undefined): string[] {
    if (!value)
        return [];
    try {
        return JSON.parse(value) as string[];
    }
    catch {
        return [];
    }
}
function gradeMatchingAnswer(answer: string, accepted: string[]): boolean {
    try {
        const pairs = JSON.parse(answer) as Record<string, string>;
        if (!pairs || typeof pairs !== "object" || Array.isArray(pairs))
            return false;
        const expected = new Map<string, string>();
        for (const item of accepted) {
            const eq = item.indexOf("=");
            if (eq <= 0)
                return false;
            expected.set(item.slice(0, eq), item.slice(eq + 1));
        }
        if (expected.size === 0 || Object.keys(pairs).length !== expected.size)
            return false;
        for (const [ar, la] of expected) {
            if (pairs[ar] !== la)
                return false;
        }
        return true;
    }
    catch {
        return false;
    }
}
function gradeExercise(exercise: {
    type: string;
    promptArabic: string | null;
}, answer: string, accepted: string[]): boolean {
    if (exercise.type === "intro")
        return true;
    if (exercise.type === "matching")
        return gradeMatchingAnswer(answer, accepted);
    if (exercise.type === "type_transliteration" ||
        exercise.type === "build_transliteration") {
        return validateAnswer(exercise.promptArabic, answer, accepted).correct;
    }
    if (exercise.type === "find_mistake") {
        const expectedWrong = accepted.includes("wrong");
        return ((answer === "wrong" && expectedWrong) ||
            (answer === "right" && !expectedWrong));
    }
    return accepted.some((a) => sameAnswer(a, answer));
}
async function gradeReviewAnswer(userId: string, exerciseId: string, answer: string) {
    const match = /^review-(.+)-(\d+)$/.exec(exerciseId);
    if (!match)
        throw new Error("Invalid review exercise");
    const conceptId = match[1];
    const concept = await prisma.concept.findUnique({ where: { id: conceptId } });
    if (!concept?.latin || !concept.arabic)
        throw new Error("Invalid review exercise");
    const [due, mastery] = await Promise.all([
        prisma.reviewQueueItem.findUnique({
            where: { userId_conceptId: { userId, conceptId } },
        }),
        prisma.userConceptMastery.findUnique({
            where: { userId_conceptId: { userId, conceptId } },
        }),
    ]);
    if (!due && !(mastery && mastery.mastery < 0.8 && mastery.incorrectCount > 0)) {
        throw new Error("Concept not due for review");
    }
    const accepted = [concept.latin, reviewLabel(concept.latin)];
    const correct = accepted.some((a) => sameAnswer(a, answer));
    const existing = mastery;
    const nextMastery = Math.min(1, Math.max(0, (existing?.mastery ?? 0) + (correct ? 0.12 : -0.15)));
    await prisma.userConceptMastery.upsert({
        where: { userId_conceptId: { userId, conceptId } },
        create: {
            userId,
            conceptId,
            mastery: nextMastery,
            exposures: 1,
            correctCount: correct ? 1 : 0,
            incorrectCount: correct ? 0 : 1,
            lastSeenAt: new Date(),
            nextReviewAt: new Date(Date.now() + (correct ? 2 : 0.25) * 86400000),
        },
        update: {
            mastery: nextMastery,
            exposures: { increment: 1 },
            correctCount: correct ? { increment: 1 } : undefined,
            incorrectCount: correct ? undefined : { increment: 1 },
            lastSeenAt: new Date(),
            nextReviewAt: new Date(Date.now() + (correct ? 2 : 0.25) * 86400000),
        },
    });
    if (correct && nextMastery >= 0.8) {
        await prisma.reviewQueueItem.deleteMany({ where: { userId, conceptId } });
    }
    else {
        await prisma.reviewQueueItem.upsert({
            where: { userId_conceptId: { userId, conceptId } },
            create: {
                userId,
                conceptId,
                priority: correct ? 1 : 3,
                reason: correct ? "spaced" : "mistake",
                dueAt: new Date(Date.now() + (correct ? 2 : 0.25) * 86400000),
            },
            update: {
                priority: correct ? 1 : 3,
                reason: correct ? "spaced" : "mistake",
                dueAt: new Date(Date.now() + (correct ? 2 : 0.25) * 86400000),
            },
        });
    }
    await trackEvent(correct ? "exercise_answered" : "exercise_incorrect", userId, {
        exerciseId,
        review: true,
        conceptId,
    });
    return { correct };
}
async function accuracyFromAttempts(userId: string, lessonId: string) {
    const [progress, exercises] = await Promise.all([
        prisma.userLessonProgress.findUnique({
            where: { userId_lessonId: { userId, lessonId } },
        }),
        prisma.exercise.findMany({
            where: { lessonId },
            select: { id: true, type: true },
        }),
    ]);
    if (exercises.length === 0)
        throw new Error("Lesson has no exercises");
    const since = progress?.startedAt ?? new Date(0);
    const attempts = await prisma.exerciseAttempt.findMany({
        where: {
            userId,
            exerciseId: { in: exercises.map((e) => e.id) },
            createdAt: { gte: since },
        },
        orderBy: { createdAt: "desc" },
        select: { exerciseId: true, correct: true },
    });
    const latest = new Map<string, boolean>();
    for (const attempt of attempts) {
        if (!latest.has(attempt.exerciseId))
            latest.set(attempt.exerciseId, attempt.correct);
    }
    if (latest.size < exercises.length)
        throw new Error("Lesson not finished");
    const scored = exercises.filter((e) => e.type !== "intro");
    if (scored.length === 0)
        return { accuracy: 1, perfect: true };
    const correctCount = scored.filter((e) => latest.get(e.id)).length;
    const accuracy = correctCount / scored.length;
    const perfect = correctCount === scored.length;
    return { accuracy, perfect };
}
export async function submitExerciseAnswer(opts: {
    exerciseId: string;
    answer: string;
}) {
    const session = await getSession();
    if (!session?.user?.id)
        throw new Error("Unauthorized");
    const input = z
        .object({ exerciseId: z.string().min(1).max(100), answer: z.string().max(2000) })
        .parse(opts);
    opts = input;
    if (opts.exerciseId.startsWith("review-")) {
        return gradeReviewAnswer(session.user.id, opts.exerciseId, opts.answer);
    }
    const exercise = await prisma.exercise.findUniqueOrThrow({
        where: { id: opts.exerciseId },
        include: { lesson: { select: { id: true, published: true } } },
    });
    if (!exercise.lesson.published)
        throw new Error("Lesson not available");
    await assertLessonPlayable(session.user.id, exercise.lesson.id);
    const accepted = parseJsonArray(exercise.correctAnswers);
    const conceptIds = parseJsonArray(exercise.conceptIds);
    const correct = gradeExercise(exercise, opts.answer, accepted);
    await applyExerciseResult({
        userId: session.user.id,
        exerciseId: exercise.id,
        conceptIds,
        correct,
        userAnswer: opts.answer,
        expectedAnswer: accepted[0],
    });
    return { correct };
}
export async function finishLesson(opts: {
    lessonId: string;
}) {
    const session = await getSession();
    if (!session?.user?.id)
        throw new Error("Unauthorized");
    opts = z.object({ lessonId: z.string().min(1).max(100) }).parse(opts);
    await assertLessonPlayable(session.user.id, opts.lessonId);
    const { accuracy, perfect } = await accuracyFromAttempts(session.user.id, opts.lessonId);
    const result = await completeLesson({
        userId: session.user.id,
        lessonId: opts.lessonId,
        accuracy,
        perfect,
    });
    revalidatePath("/learn");
    revalidatePath("/progress");
    return { ...result, accuracy, perfect };
}
export async function startLesson(lessonId: string) {
    const session = await getSession();
    if (!session?.user?.id)
        throw new Error("Unauthorized");
    lessonId = z.string().min(1).max(100).parse(lessonId);
    const userId = session.user.id;
    await assertLessonPlayable(userId, lessonId);
    const now = new Date();
    const opened = await prisma.userLessonProgress.updateMany({
        where: { userId, lessonId, status: { in: ["available", "locked"] } },
        data: { status: "in_progress", startedAt: now },
    });
    if (opened.count === 0) {
        const existing = await prisma.userLessonProgress.findUnique({
            where: { userId_lessonId: { userId, lessonId } },
            select: { status: true },
        });
        if (!existing) {
            try {
                await prisma.userLessonProgress.create({
                    data: { userId, lessonId, status: "in_progress", startedAt: now },
                });
            }
            catch {
                return;
            }
        }
        else {
            await prisma.userLessonProgress.updateMany({
                where: { userId, lessonId, status: "in_progress", startedAt: null },
                data: { startedAt: now },
            });
            return;
        }
    }
    await trackEvent("lesson_started", userId, { lessonId });
}
export async function completeOnboarding(readingLevel: string) {
    const session = await getSession();
    if (!session?.user?.id)
        throw new Error("Unauthorized");
    const level = z.enum(["none", "some", "slow"]).parse(readingLevel);
    const current = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { onboardingDone: true },
    });
    if (!current)
        throw new Error("Unauthorized");
    if (current.onboardingDone)
        return;
    await ensurePathUnlocked(session.user.id);
    if (level === "some" || level === "slow") {
        const lessons = await prisma.lesson.findMany({
            where: { published: true, unit: { stage: { lte: level === "slow" ? 3 : 2 } } },
            orderBy: [{ unit: { order: "asc" } }, { order: "asc" }],
        });
        for (const lesson of lessons) {
            await prisma.userLessonProgress.upsert({
                where: {
                    userId_lessonId: {
                        userId: session.user.id,
                        lessonId: lesson.id,
                    },
                },
                create: {
                    userId: session.user.id,
                    lessonId: lesson.id,
                    status: "available",
                },
                update: {},
            });
        }
        if (level === "slow") {
            const early = await prisma.lesson.findMany({
                where: { published: true, unit: { stage: 1 } },
            });
            for (const lesson of early) {
                await prisma.userLessonProgress.upsert({
                    where: {
                        userId_lessonId: {
                            userId: session.user.id,
                            lessonId: lesson.id,
                        },
                    },
                    create: {
                        userId: session.user.id,
                        lessonId: lesson.id,
                        status: "completed",
                        accuracy: 1,
                        completedAt: new Date(),
                    },
                    update: { status: "completed", completedAt: new Date() },
                });
            }
        }
    }
    await prisma.user.updateMany({
        where: { id: session.user.id, onboardingDone: false },
        data: { onboardingDone: true, readingLevel: level },
    });
    revalidatePath("/learn");
    revalidatePath("/onboarding");
}
const PASSWORD_TOO_LONG = "Use a password of at most 72 bytes (72 plain characters)";
function exceedsPasswordBytes(password: unknown): boolean {
    return typeof password === "string" && new TextEncoder().encode(password).length > 72;
}
const credentialsSchema = z.object({
    email: z.string().trim().email().max(254),
    password: z.string().min(6).max(128),
    name: z.string().max(80).optional(),
});
export async function registerUser(opts: {
    email: string;
    password: string;
    name?: string;
}): Promise<{ ok: true; id: string; email: string | null } | { ok: false; error: string }> {
    if (exceedsPasswordBytes(opts.password))
        return { ok: false, error: PASSWORD_TOO_LONG };
    const parsed = credentialsSchema.safeParse(opts);
    if (!parsed.success)
        return { ok: false, error: "Enter a valid email and a password of at least 6 characters" };
    const source = sourceKey(await headers());
    const permitted = allow(`register:${source.key}`, source.known ? 20 : 10, 60 * 60_000) && (source.known || allow("register:all", 2000, 60 * 60_000));
    if (!permitted)
        return { ok: false, error: "Too many attempts. Try again later." };
    const { hash } = await import("bcryptjs");
    const email = parsed.data.email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing)
        return { ok: false, error: "That email is already registered" };
    const passwordHash = await hash(parsed.data.password, 10);
    let user;
    try {
        user = await prisma.user.create({
            data: {
                email,
                passwordHash,
                name: parsed.data.name?.trim() || email.split("@")[0],
                onboardingDone: false,
            },
        });
    }
    catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
            return { ok: false, error: "That email is already registered" };
        throw error;
    }
    await ensurePathUnlocked(user.id);
    return { ok: true, id: user.id, email: user.email };
}
export async function requestPasswordReset(email: string) {
    const parsed = z.string().email().max(254).safeParse(email);
    if (!parsed.success)
        return { ok: true };
    const normalized = parsed.data.toLowerCase().trim();
    const source = sourceKey(await headers());
    if (!allow(`reset:src:${source.key}`, 10, 60 * 60_000) ||
        !allow(`reset:${source.key}:${normalized}`, 3, 60 * 60_000) ||
        !allow(`reset:email:${normalized}`, 30, 60 * 60_000) ||
        (!source.known && !allow("reset:all", 2000, 60 * 60_000)))
        return { ok: true };
    const user = await prisma.user.findUnique({
        where: { email: normalized },
    });
    if (!user)
        return { ok: true };
    const token = crypto.randomUUID() + crypto.randomUUID();
    const expires = new Date(Date.now() + 1000 * 60 * 60);
    await prisma.passwordResetToken.create({
        data: { userId: user.id, token, expires },
    });
    if (process.env.NODE_ENV === "development") {
        console.log(`[password-reset] ${normalized}: /reset-password?token=${token}`);
    }
    return { ok: true, devToken: process.env.NODE_ENV === "development" ? token : undefined };
}
export async function resetPassword(token: string, password: string): Promise<{ ok: true } | { ok: false; error: string }> {
    const { hash } = await import("bcryptjs");
    const input = z
        .object({ token: z.string().min(20).max(200), password: z.string().min(6).max(128) })
        .safeParse({ token, password });
    if (exceedsPasswordBytes(password))
        return { ok: false, error: PASSWORD_TOO_LONG };
    if (!input.success)
        return { ok: false, error: "Use a password of at least 6 characters" };
    const source = sourceKey(await headers());
    const permitted = allow(`reset-use:${source.key}`, source.known ? 20 : 10, 60 * 60_000) && (source.known || allow("reset-use:all", 2000, 60 * 60_000));
    if (!permitted)
        return { ok: false, error: "Too many attempts. Try again later." };
    const passwordHash = await hash(input.data.password, 10);
    const claimedUser = await prisma.$transaction(async (tx) => {
        const claimed = await tx.passwordResetToken.updateMany({
            where: { token: input.data.token, used: false, expires: { gt: new Date() } },
            data: { used: true },
        });
        if (claimed.count !== 1)
            return null;
        const row = await tx.passwordResetToken.findUniqueOrThrow({ where: { token: input.data.token } });
        await tx.user.update({
            where: { id: row.userId },
            data: { passwordHash },
        });
        await tx.passwordResetToken.updateMany({
            where: { userId: row.userId, used: false },
            data: { used: true },
        });
        return row.userId;
    });
    if (!claimedUser)
        return { ok: false, error: "This reset link is invalid or has expired" };
    return { ok: true };
}
