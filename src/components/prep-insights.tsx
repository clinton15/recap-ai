"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ConfidenceIndicator } from "@/components/confidence-indicator";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { ConfidenceTrendPoint, PrepInsights } from "@/lib/types";

type PrepInsightsViewProps = {
  trend: ConfidenceTrendPoint[];
};

type TooltipPayload = {
  payload?: ConfidenceTrendPoint;
  value?: number;
};

function ConfidenceTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayload[];
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) {
    return null;
  }

  return (
    <div className="rounded-lg border bg-white p-3 shadow-sm">
      <p className="mb-2 text-sm font-medium">{point.label}</p>
      <div className="flex items-center gap-2">
        <ConfidenceIndicator value={point.averageConfidence} />
        <span className="text-xs text-muted-foreground">
          {point.averageConfidence.toFixed(1)} average
        </span>
      </div>
    </div>
  );
}

function PrepLoading() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        Analyzing your interview history...
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Card key={index}>
            <CardHeader>
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-4 w-full" />
            </CardHeader>
            <CardContent className="space-y-3">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-4 w-2/3" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function PrepInsightsView({ trend }: PrepInsightsViewProps) {
  const [insights, setInsights] = useState<PrepInsights | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadInsights = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/prep", { cache: "no-store" });
      const payload = (await response.json()) as PrepInsights & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error ?? "Failed to analyze interview history.");
      }

      setInsights(payload);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Failed to analyze interview history."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInsights();
  }, [loadInsights]);

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>Confidence trend</CardTitle>
          <CardDescription>
            Average confidence across extracted topics for each interview.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {trend.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No confidence data is available yet. Add detailed notes to your
              next interview.
            </p>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend} margin={{ top: 8, right: 12, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: "#64748b", fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    domain={[1, 5]}
                    ticks={[1, 2, 3, 4, 5]}
                    allowDecimals={false}
                    tick={{ fill: "#64748b", fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip content={<ConfidenceTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="averageConfidence"
                    stroke="#4338CA"
                    strokeWidth={2}
                    dot={{ fill: "#4338CA", r: 4 }}
                    activeDot={{ fill: "#4338CA", r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <section className="space-y-4 rounded-xl border border-primary/20 bg-indigo-50/40 p-5">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            Your next-interview prep
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Patterns and priorities generated from your complete history.
          </p>
        </div>

        {loading ? (
          <PrepLoading />
        ) : error ? (
          <Card>
            <CardHeader>
              <CardTitle>Analysis unavailable</CardTitle>
              <CardDescription>{error}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={() => void loadInsights()}>Try again</Button>
            </CardContent>
          </Card>
        ) : insights ? (
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Recurring gaps</CardTitle>
                <CardDescription>
                  Repeated topics with confidence of 3 or below.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {insights.recurring_gaps.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No recurring gaps yet. More interview data will make this
                    pattern clearer.
                  </p>
                ) : (
                  <ul className="list-disc space-y-2 pl-5 text-sm">
                    {insights.recurring_gaps.map((gap) => (
                      <li key={gap}>{gap}</li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card className="border-primary/30">
              <CardHeader>
                <CardTitle>3 study priorities</CardTitle>
                <CardDescription>
                  Ranked by likely impact on your next interview.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ol className="space-y-3 text-sm">
                  {insights.study_priorities.map((priority, index) => (
                    <li key={priority} className="flex gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                        {index + 1}
                      </span>
                      <span className="pt-0.5">{priority}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Encouraging pattern</CardTitle>
                <CardDescription>
                  A strength worth carrying into the next one.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed">
                  {insights.one_encouraging_observation}
                </p>
              </CardContent>
            </Card>
          </div>
        ) : null}
      </section>
    </div>
  );
}
