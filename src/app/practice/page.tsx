import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { PracticeSession } from "@/components/practice/PracticeSession";
export default async function PracticePage() {
    const session = await getSession();
    if (!session?.user?.id)
        redirect("/login");
    return (<div className="min-h-[100dvh] pb-24 sm:pb-10">
      <AppNav active="practice"/>
      <main className="mx-auto max-w-lg px-4 pt-6">
        <h1 className="text-2xl font-bold">Practice</h1>
        <p className="mt-1 text-ink-muted">
          Drill words and phrases by what they mean and how they sound.
        </p>
        <PracticeSession />
      </main>
    </div>);
}
