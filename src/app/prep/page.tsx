import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { PrepInsightsView } from "@/components/prep-insights";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import type {
  ConfidenceTrendPoint,
  ExtractedTopic,
  Interview,
} from "@/lib/types";

function createTrend(
  interviews: Interview[],
  topics: ExtractedTopic[]
): ConfidenceTrendPoint[] {
  const topicsByInterview = new Map<string, number[]>();

  topics.forEach((topic) => {
    const scores = topicsByInterview.get(topic.interview_id) ?? [];
    scores.push(topic.confidence);
    topicsByInterview.set(topic.interview_id, scores);
  });

  return interviews.flatMap((interview) => {
    const scores = topicsByInterview.get(interview.id);
    if (!scores?.length) {
      return [];
    }

    const average =
      scores.reduce((total, score) => total + score, 0) / scores.length;
    const date = new Date(`${interview.interview_date}T00:00:00`);

    return [
      {
        date: interview.interview_date,
        label: date.toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        }),
        averageConfidence: Math.round(average * 10) / 10,
      },
    ];
  });
}

export default async function PrepPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: interviews } = await supabase
    .from("interviews")
    .select("*")
    .eq("user_id", user.id)
    .order("interview_date", { ascending: true })
    .returns<Interview[]>();

  const interviewList = interviews ?? [];
  let trend: ConfidenceTrendPoint[] = [];

  if (interviewList.length >= 2) {
    const { data: topics } = await supabase
      .from("extracted_topics")
      .select("*")
      .in(
        "interview_id",
        interviewList.map((interview) => interview.id)
      )
      .returns<ExtractedTopic[]>();

    trend = createTrend(interviewList, topics ?? []);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader email={user.email} />
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Prep for next time
          </h1>
          <p className="mt-1 text-muted-foreground">
            Turn your interview history into a focused study plan.
          </p>
        </div>

        {interviewList.length < 2 ? (
          <Card>
            <CardHeader>
              <CardTitle>One more retrospective unlocks prep insights</CardTitle>
              <CardDescription>
                You have logged {interviewList.length} of 2 interviews needed.
                Add another interview so Recap can spot recurring gaps and
                recommend what to study.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild>
                <Link href="/interviews/new">Log another interview</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <PrepInsightsView trend={trend} />
        )}
      </main>
    </div>
  );
}
