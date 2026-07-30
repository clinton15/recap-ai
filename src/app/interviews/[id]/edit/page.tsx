import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { InterviewForm } from "@/components/interview-form";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import type { Interview } from "@/lib/types";

type EditInterviewPageProps = {
  params: {
    id: string;
  };
};

export default async function EditInterviewPage({
  params,
}: EditInterviewPageProps) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: interview } = await supabase
    .from("interviews")
    .select("*")
    .eq("id", params.id)
    .eq("user_id", user.id)
    .single<Interview>();

  if (!interview) {
    notFound();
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
              Edit interview
            </h1>
            <p className="mt-1 text-muted-foreground">
              Update the details for {interview.company}.
            </p>
          </div>
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <Link href={`/interviews/${interview.id}`}>Back</Link>
          </Button>
        </div>

        <InterviewForm
          interview={interview}
          companySuggestions={companySuggestions}
        />
      </main>
    </div>
  );
}
