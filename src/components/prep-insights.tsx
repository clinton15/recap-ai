"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { downloadPrepPdf } from "@/lib/prep-pdf";
import type {
  ConfidenceTrendPoint,
  PrepInsights,
  TopicConfidenceTrend,
} from "@/lib/types";
import { Download } from "lucide-react";

type PrepFilterOption =
  | { type: "all" }
  | { type: "role"; value: string }
  | { type: "company"; value: string };

type PrepInsightsViewProps = {
  trend: ConfidenceTrendPoint[];
  topicTrends: TopicConfidenceTrend[];
  roles: string[];
  companies: string[];
};

type TooltipPayload = {
  payload?: ConfidenceTrendPoint;
  value?: number;
};

function ConfidenceTooltip({
  active,
  payload,
  scoreLabel,
}: {
  active?: boolean;
  payload?: TooltipPayload[];
  scoreLabel: string;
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
          {point.averageConfidence.toFixed(1)} {scoreLabel}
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

function parseFilterValue(raw: string): PrepFilterOption {
  if (raw.startsWith("role:")) {
    return { type: "role", value: raw.slice("role:".length) };
  }
  if (raw.startsWith("company:")) {
    return { type: "company", value: raw.slice("company:".length) };
  }
  return { type: "all" };
}

function filterToSelectValue(filter: PrepFilterOption) {
  if (filter.type === "role") {
    return `role:${filter.value}`;
  }
  if (filter.type === "company") {
    return `company:${filter.value}`;
  }
  return "all";
}

function buildPrepUrl(filter: PrepFilterOption) {
  const params = new URLSearchParams();
  if (filter.type === "role") {
    params.set("role", filter.value);
  } else if (filter.type === "company") {
    params.set("company", filter.value);
  }
  const query = params.toString();
  return query ? `/api/prep?${query}` : "/api/prep";
}

export function PrepInsightsView({
  trend,
  topicTrends,
  roles,
  companies,
}: PrepInsightsViewProps) {
  const [filter, setFilter] = useState<PrepFilterOption>({ type: "all" });
  const [selectedTopic, setSelectedTopic] = useState("overall");
  const [insights, setInsights] = useState<PrepInsights | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const hasFilters = roles.length > 0 || companies.length > 0;

  const chartData = useMemo(() => {
    if (selectedTopic === "overall") {
      return trend;
    }

    return (
      topicTrends.find((entry) => entry.topic === selectedTopic)?.points ?? []
    );
  }, [selectedTopic, topicTrends, trend]);

  const chartDescription =
    selectedTopic === "overall"
      ? "Average confidence across extracted topics for each interview."
      : `Confidence for “${selectedTopic}” across the interviews where it appeared.`;

  const scoreLabel = selectedTopic === "overall" ? "average" : "confidence";

  const scopeDescription = useMemo(() => {
    if (filter.type === "role") {
      return `Patterns from interviews with roles similar to “${filter.value}”.`;
    }
    if (filter.type === "company") {
      return `Patterns from interviews at companies similar to “${filter.value}”.`;
    }
    return "Patterns and priorities generated from your complete history.";
  }, [filter]);

  const scopeLabel = useMemo(() => {
    if (filter.type === "role") {
      return `Role — ${filter.value}`;
    }
    if (filter.type === "company") {
      return `Company — ${filter.value}`;
    }
    return "All interviews";
  }, [filter]);

  const loadInsights = useCallback(async (nextFilter: PrepFilterOption) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(buildPrepUrl(nextFilter), {
        cache: "no-store",
      });
      const payload = (await response.json()) as PrepInsights & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error ?? "Failed to analyze interview history.");
      }

      setInsights(payload);
    } catch (loadError) {
      setInsights(null);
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
    void loadInsights(filter);
  }, [filter, loadInsights]);

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader className="gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <CardTitle>Confidence trend</CardTitle>
            <CardDescription>{chartDescription}</CardDescription>
          </div>
          {topicTrends.length > 0 && (
            <div className="w-full space-y-2 sm:w-72">
              <Label htmlFor="topic-trend">Topic</Label>
              <select
                id="topic-trend"
                className="flex h-10 w-full rounded-md border border-input bg-white px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                value={selectedTopic}
                onChange={(event) => setSelectedTopic(event.target.value)}
              >
                <option value="overall">Overall average</option>
                {topicTrends.map((entry) => (
                  <option key={entry.topic} value={entry.topic}>
                    {entry.topic}
                  </option>
                ))}
              </select>
            </div>
          )}
        </CardHeader>
        <CardContent>
          {chartData.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {selectedTopic === "overall"
                ? "No confidence data is available yet. Add detailed notes to your next interview."
                : "This topic doesn’t have enough interview points to chart yet."}
            </p>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={chartData}
                  margin={{ top: 8, right: 12, left: -20 }}
                >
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
                  <Tooltip
                    content={<ConfidenceTooltip scoreLabel={scoreLabel} />}
                  />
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
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">
              Your next-interview prep
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {scopeDescription}
            </p>
          </div>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:items-end">
            {insights && !loading && !error && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadPrepPdf({
                    insights,
                    scopeLabel,
                  })
                }
              >
                <Download className="mr-2 h-4 w-4" />
                Download PDF
              </Button>
            )}

            {hasFilters && (
              <div className="w-full space-y-2 sm:w-72">
                <Label htmlFor="prep-scope">Analyze by</Label>
                <select
                  id="prep-scope"
                  className="flex h-10 w-full rounded-md border border-input bg-white px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  value={filterToSelectValue(filter)}
                  onChange={(event) =>
                    setFilter(parseFilterValue(event.target.value))
                  }
                >
                  <option value="all">All interviews</option>
                  {roles.length > 0 && (
                    <optgroup label="Role">
                      {roles.map((role) => (
                        <option key={`role:${role}`} value={`role:${role}`}>
                          {role}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {companies.length > 0 && (
                    <optgroup label="Company">
                      {companies.map((company) => (
                        <option
                          key={`company:${company}`}
                          value={`company:${company}`}
                        >
                          {company}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
            )}
          </div>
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
              <Button onClick={() => void loadInsights(filter)}>
                Try again
              </Button>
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
