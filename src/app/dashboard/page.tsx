import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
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
import type { Interview } from "@/lib/types";

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default async function DashboardPage() {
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
    .order("interview_date", { ascending: false })
    .returns<Interview[]>();

  const interviewList = interviews ?? [];

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader email={user.email} />
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Dashboard
            </h1>
            <p className="mt-1 text-muted-foreground">
              Your interview retrospectives will show up here.
            </p>
          </div>
          <Button asChild className="w-full sm:w-auto">
            <Link href="/interviews/new">Log new interview</Link>
          </Button>
        </div>

        {interviewList.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>No interviews yet</CardTitle>
              <CardDescription>
                Log your first interview brain-dump to start extracting topics
                and spotting patterns.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild>
                <Link href="/interviews/new">Log your first interview</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {interviewList.map((interview) => (
              <Link key={interview.id} href={`/interviews/${interview.id}`}>
                <Card className="transition-colors hover:border-slate-300">
                  <CardHeader className="space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <CardTitle>{interview.company}</CardTitle>
                        <CardDescription>
                          {formatDate(interview.interview_date)}
                        </CardDescription>
                      </div>
                      <Badge variant="secondary">{interview.role}</Badge>
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
