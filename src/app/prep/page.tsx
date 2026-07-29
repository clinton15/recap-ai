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
  TopicConfidenceTrend,
} from "@/lib/types";

function formatTrendLabel(interviewDate: string) {
  return new Date(`${interviewDate}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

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

    return [
      {
        date: interview.interview_date,
        label: formatTrendLabel(interview.interview_date),
        averageConfidence: Math.round(average * 10) / 10,
      },
    ];
  });
}

function createTopicTrends(
  interviews: Interview[],
  topics: ExtractedTopic[]
): TopicConfidenceTrend[] {
  const interviewById = new Map(
    interviews.map((interview) => [interview.id, interview])
  );

  // Group by normalized topic name; keep a display label from the first sighting.
  const byTopic = new Map<
    string,
    {
      displayName: string;
      byInterview: Map<string, number[]>;
    }
  >();

  topics.forEach((topic) => {
    if (!interviewById.has(topic.interview_id)) {
      return;
    }

    const key = topic.topic.trim().toLowerCase();
    if (!key) {
      return;
    }

    const entry = byTopic.get(key) ?? {
      displayName: topic.topic.trim(),
      byInterview: new Map<string, number[]>(),
    };
    const scores = entry.byInterview.get(topic.interview_id) ?? [];
    scores.push(topic.confidence);
    entry.byInterview.set(topic.interview_id, scores);
    byTopic.set(key, entry);
  });

  const orderedInterviewIds = interviews.map((interview) => interview.id);

  return Array.from(byTopic.values())
    .filter((entry) => entry.byInterview.size >= 2)
    .map((entry) => {
      const points = orderedInterviewIds.flatMap((interviewId) => {
        const scores = entry.byInterview.get(interviewId);
        const interview = interviewById.get(interviewId);
        if (!scores?.length || !interview) {
          return [];
        }

        const average =
          scores.reduce((total, score) => total + score, 0) / scores.length;

        return [
          {
            date: interview.interview_date,
            label: formatTrendLabel(interview.interview_date),
            averageConfidence: Math.round(average * 10) / 10,
          },
        ];
      });

      return {
        topic: entry.displayName,
        points,
      };
    })
    .sort((a, b) => a.topic.localeCompare(b.topic));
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
  let topicTrends: TopicConfidenceTrend[] = [];

  const roles = Array.from(
    new Set(
      interviewList
        .map((interview) => interview.role.trim())
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b));

  const companies = Array.from(
    new Set(
      interviewList
        .map((interview) => interview.company.trim())
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b));

  if (interviewList.length >= 2) {
    const { data: topics } = await supabase
      .from("extracted_topics")
      .select("*")
      .in(
        "interview_id",
        interviewList.map((interview) => interview.id)
      )
      .returns<ExtractedTopic[]>();

    const extractedTopics = topics ?? [];
    trend = createTrend(interviewList, extractedTopics);
    topicTrends = createTopicTrends(interviewList, extractedTopics);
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
          <PrepInsightsView
            trend={trend}
            topicTrends={topicTrends}
            roles={roles}
            companies={companies}
          />
        )}
      </main>
    </div>
  );
}
