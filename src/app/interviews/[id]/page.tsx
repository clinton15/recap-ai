import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { ConfidenceIndicator } from "@/components/confidence-indicator";
import { DeleteInterviewButton } from "@/components/delete-interview-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import type { ExtractedTopic, Interview } from "@/lib/types";

type InterviewDetailPageProps = {
  params: {
    id: string;
  };
};

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default async function InterviewDetailPage({
  params,
}: InterviewDetailPageProps) {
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

  const { data: topics } = await supabase
    .from("extracted_topics")
    .select("*")
    .eq("interview_id", interview.id)
    .order("created_at", { ascending: true })
    .returns<ExtractedTopic[]>();

  const extractedTopics = topics ?? [];

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader email={user.email} />
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {interview.company}
              </h1>
              <Badge variant="secondary">{interview.role}</Badge>
            </div>
            <p className="text-muted-foreground">
              {formatDate(interview.interview_date)}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Button asChild variant="outline" className="w-full sm:w-auto">
              <Link href="/dashboard">Back to dashboard</Link>
            </Button>
            <Button asChild variant="outline" className="w-full sm:w-auto">
              <Link href={`/interviews/${interview.id}/edit`}>Edit</Link>
            </Button>
            <DeleteInterviewButton
              interviewId={interview.id}
              company={interview.company}
            />
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Raw notes</CardTitle>
            <CardDescription>
              Your original brain-dump from this interview.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
              {interview.raw_notes}
            </p>
          </CardContent>
        </Card>

        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">
              Extracted topics
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Confidence is based on how you described each answer.
            </p>
          </div>

          {extractedTopics.length === 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>No topics extracted</CardTitle>
                <CardDescription>
                  The notes may have been too vague. Try logging another
                  interview with more concrete details about what was asked.
                </CardDescription>
              </CardHeader>
            </Card>
          ) : (
            <div className="grid gap-4">
              {extractedTopics.map((topic) => (
                <Card key={topic.id}>
                  <CardHeader className="space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <CardTitle className="text-base">{topic.topic}</CardTitle>
                      <ConfidenceIndicator value={topic.confidence} />
                    </div>
                    <CardDescription>{topic.summary}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
