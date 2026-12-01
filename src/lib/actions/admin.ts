"use server";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { REVIEW_SESSION_SIZE, claimReviewReward, getReviewConcepts, trackEvent } from "@/lib/learning";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { pickDistractors } from "@/lib/review";
import { acceptedSounds, reviewLabel } from "@/lib/transliteration/engine";
async function requireAdmin() {
    const session = await getSession();
    if (!session?.user?.id)
        throw new Error("Unauthorized");
    const user = await prisma.user.findUnique({
        where: { id: session.user.id },
    });
    if (!user)
        throw new Error("Unauthorized");
    if (user.role !== "admin") {
        throw new Error("Forbidden");
    }
    return user;
}
const idField = z.string().min(1).max(100);
const slugField = z.string().min(1).max(100).regex(/^[a-z0-9-]+$/);
const unitSchema = z.object({
    id: idField.optional(),
    courseId: idField,
    slug: slugField,
    title: z.string().min(1).max(200),
    description: z.string().max(1000),
    stage: z.number().int().min(0).max(20),
    order: z.number().int().min(0).max(1000),
    published: z.boolean(),
});
const lessonSchema = z.object({
    id: idField.optional(),
    unitId: idField,
    slug: slugField,
    title: z.string().min(1).max(200),
    description: z.string().max(1000),
    order: z.number().int().min(0).max(1000),
    xpReward: z.number().int().min(0).max(500),
    estimatedMin: z.number().int().min(0).max(120),
    published: z.boolean(),
});
const exerciseTypes = [
    "intro",
    "arabic_to_latin_mc",
    "speed_recognition",
    "latin_to_arabic_mc",
    "matching",
    "similar_letter",
    "connected_form",
    "build_transliteration",
    "type_transliteration",
    "find_mistake",
] as const;
const jsonArrayField = z.string().max(5000).refine((value) => {
    try {
        return Array.isArray(JSON.parse(value));
    }
    catch {
        return false;
    }
});
const exerciseSchema = z.object({
    id: idField.optional(),
    lessonId: idField,
    type: z.string().refine((value) => (exerciseTypes as readonly string[]).includes(value)),
    promptArabic: z.string().max(500).optional(),
    promptLatin: z.string().max(500).optional(),
    promptText: z.string().max(1000).optional(),
    correctAnswers: jsonArrayField,
    distractors: jsonArrayField.optional().or(z.literal("")),
    tokens: jsonArrayField.optional().or(z.literal("")),
    options: jsonArrayField.optional().or(z.literal("")),
    explanation: z.string().max(1000).optional(),
    difficulty: z.number().int().min(1).max(5),
    order: z.number().int().min(0).max(1000),
    conceptIds: jsonArrayField,
});
export async function adminUpsertUnit(input: z.input<typeof unitSchema>) {
    await requireAdmin();
    const data = unitSchema.parse(input);
    if (data.id) {
        await prisma.unit.update({
            where: { id: data.id },
            data: {
                slug: data.slug,
                title: data.title,
                description: data.description,
                stage: data.stage,
                order: data.order,
                published: data.published,
            },
        });
    }
    else {
        await prisma.unit.create({
            data: {
                courseId: data.courseId,
                slug: data.slug,
                title: data.title,
                description: data.description,
                stage: data.stage,
                order: data.order,
                published: data.published,
            },
        });
    }
    revalidatePath("/admin");
    revalidatePath("/learn");
}
export async function adminUpsertLesson(input: z.input<typeof lessonSchema>) {
    await requireAdmin();
    const data = lessonSchema.parse(input);
    if (data.id) {
        await prisma.lesson.update({
            where: { id: data.id },
            data: {
                slug: data.slug,
                title: data.title,
                description: data.description,
                order: data.order,
                xpReward: data.xpReward,
                estimatedMin: data.estimatedMin,
                published: data.published,
            },
        });
    }
    else {
        await prisma.lesson.create({
            data: {
                unitId: data.unitId,
                slug: data.slug,
                title: data.title,
                description: data.description,
                order: data.order,
                xpReward: data.xpReward,
                estimatedMin: data.estimatedMin,
                published: data.published,
            },
        });
    }
    revalidatePath("/admin");
    revalidatePath("/learn");
}
export async function adminUpsertExercise(input: z.input<typeof exerciseSchema>) {
    await requireAdmin();
    const data = exerciseSchema.parse(input);
    const payload = {
        lessonId: data.lessonId,
        type: data.type,
        promptArabic: data.promptArabic || null,
        promptLatin: data.promptLatin || null,
        promptText: data.promptText || null,
        correctAnswers: data.correctAnswers,
        distractors: data.distractors || null,
        tokens: data.tokens || null,
        options: data.options || null,
        explanation: data.explanation || null,
        difficulty: data.difficulty,
        order: data.order,
        conceptIds: data.conceptIds || "[]",
    };
    if (data.id) {
        await prisma.exercise.update({ where: { id: data.id }, data: payload });
    }
    else {
        await prisma.exercise.create({ data: payload });
    }
    revalidatePath("/admin");
}
export async function adminToggleLessonPublish(lessonId: string, published: boolean) {
    await requireAdmin();
    const args = z.object({ lessonId: idField, published: z.boolean() }).parse({ lessonId, published });
    await prisma.lesson.update({ where: { id: args.lessonId }, data: { published: args.published } });
    revalidatePath("/admin");
    revalidatePath("/learn");
}
export async function generateReviewSession() {
    const session = await getSession();
    if (!session?.user?.id)
        throw new Error("Unauthorized");
    await trackEvent("review_started", session.user.id);
    const concepts = (await getReviewConcepts(session.user.id)).slice(0, REVIEW_SESSION_SIZE);
    const pool = (await prisma.concept.findMany({
        where: { AND: [{ latin: { not: null } }, { latin: { not: "" } }] },
        select: { latin: true, kind: true },
    })).flatMap((item) => (item.latin ? [{ latin: item.latin, kind: item.kind }] : []));
    const exercises = concepts.flatMap((c, i) => {
        if (!c.arabic || !c.latin)
            return [];
        return [
            {
                id: `review-${c.id}-${i}`,
                type: "arabic_to_latin_mc",
                promptArabic: c.arabic,
                promptText: "What sound?",
                correctAnswers: [reviewLabel(c.latin)],
                distractors: pickDistractors(c.latin, c.kind, pool, acceptedSounds(c.arabic, c.latin)),
                explanation: `${c.arabic} = ${reviewLabel(c.latin)}`,
                conceptIds: [c.id],
                ephemeral: true,
            },
        ];
    });
    return { exercises, conceptCount: exercises.length };
}
export async function completeReview() {
    const session = await getSession();
    if (!session?.user?.id)
        throw new Error("Unauthorized");
    const { xp, answered, needed, reason } = await claimReviewReward(session.user.id);
    revalidatePath("/learn");
    revalidatePath("/progress");
    return { xp, answered, needed, reason };
}
