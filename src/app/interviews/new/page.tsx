import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { InterviewForm } from "@/components/interview-form";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

export default async function NewInterviewPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: companies } = await supabase
    .from("interviews")
    .select("company")
    .eq("user_id", user.id);

  const companySuggestions = Array.from(
    new Set(
      (companies ?? [])
        .map((row) => row.company?.trim())
        .filter((company): company is string => Boolean(company))
    )
  ).sort((a, b) => a.localeCompare(b));

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader email={user.email} />
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Log new interview
            </h1>
            <p className="mt-1 text-muted-foreground">
              Dump the messy notes. Recap will extract topics and confidence.
            </p>
          </div>
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <Link href="/dashboard">Back</Link>
          </Button>
        </div>

        <InterviewForm companySuggestions={companySuggestions} />
      </main>
    </div>
  );
}
