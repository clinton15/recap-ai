import { GoogleGenAI, Type } from "@google/genai";
import { NextResponse } from "next/server";
import { toFriendlyAiError } from "@/lib/ai-errors";
import { createClient } from "@/lib/supabase/server";
import type { ExtractedTopic, Interview, PrepInsights } from "@/lib/types";

const PATTERN_SYSTEM_PROMPT = `You are a career coach analyzing a candidate's history of interview topics across multiple past interviews, to help them prepare for their next one.

You will be given a list of topics they've been asked about, each with a confidence score (1-5) and which interview it came from.

Identify:
- recurring_gaps: topics that show up more than once with confidence 3 or below
- study_priorities: exactly 3 concrete, specific things to study before their next interview, ranked by impact. Be specific, not generic.
- one_encouraging_observation: one genuine strength pattern (confidence 4-5 topics that repeat), stated honestly

If there isn't enough data, say so plainly in recurring_gaps as an empty array and base study_priorities on the lowest-confidence topics available.

Respond ONLY with valid JSON, no markdown fences:
{ "recurring_gaps": ["string"], "study_priorities": ["string"], "one_encouraging_observation": "string" }`;

const PREP_INSIGHTS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    recurring_gaps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    study_priorities: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      minItems: 3,
      maxItems: 3,
    },
    one_encouraging_observation: { type: Type.STRING },
  },
  required: [
    "recurring_gaps",
    "study_priorities",
    "one_encouraging_observation",
  ],
};

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function normalizeInsights(value: PrepInsights): PrepInsights | null {
  if (
    !isStringArray(value.recurring_gaps) ||
    !isStringArray(value.study_priorities) ||
    typeof value.one_encouraging_observation !== "string"
  ) {
    return null;
  }

  const priorities = value.study_priorities
    .map((priority) => priority.trim())
    .filter(Boolean)
    .slice(0, 3);

  if (priorities.length !== 3) {
    return null;
  }

  return {
    recurring_gaps: value.recurring_gaps
      .map((gap) => gap.trim())
      .filter(Boolean),
    study_priorities: priorities,
    one_encouraging_observation:
      value.one_encouraging_observation.trim() ||
      "Keep logging interviews to reveal a consistent strength pattern.",
  };
}

export const dynamic = "force-dynamic";

function matchesSubstring(value: string, filter: string) {
  const normalizedValue = value.toLowerCase();
  const normalizedFilter = filter.toLowerCase();
  return (
    normalizedValue.includes(normalizedFilter) ||
    normalizedFilter.includes(normalizedValue)
  );
}

export async function GET(request: Request) {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured" },
        { status: 500 }
      );
    }

    const { searchParams } = new URL(request.url);
    const roleFilter = searchParams.get("role")?.trim() ?? "";
    const companyFilter = searchParams.get("company")?.trim() ?? "";

    if (roleFilter && companyFilter) {
      return NextResponse.json(
        { error: "Provide either role or company, not both" },
        { status: 400 }
      );
    }

    const { data: interviews, error: interviewsError } = await supabase
      .from("interviews")
      .select("*")
      .eq("user_id", user.id)
      .order("interview_date", { ascending: true })
      .returns<Interview[]>();

    if (interviewsError) {
      return NextResponse.json(
        { error: interviewsError.message },
        { status: 500 }
      );
    }

    if (!interviews || interviews.length < 2) {
      return NextResponse.json(
        { error: "At least two interviews are required" },
        { status: 400 }
      );
    }

    const scopedInterviews = interviews.filter((interview) => {
      if (roleFilter) {
        return matchesSubstring(interview.role, roleFilter);
      }
      if (companyFilter) {
        return matchesSubstring(interview.company, companyFilter);
      }
      return true;
    });

    if (scopedInterviews.length < 2) {
      const scopeLabel = roleFilter
        ? `role "${roleFilter}"`
        : companyFilter
          ? `company "${companyFilter}"`
          : "this filter";
      return NextResponse.json(
        {
          error: `Need at least two interviews matching ${scopeLabel} to spot patterns. Try a broader filter or log more interviews.`,
        },
        { status: 400 }
      );
    }

    const { data: topics, error: topicsError } = await supabase
      .from("extracted_topics")
      .select("*")
      .in(
        "interview_id",
        scopedInterviews.map((interview) => interview.id)
      )
      .returns<ExtractedTopic[]>();

    if (topicsError) {
      return NextResponse.json({ error: topicsError.message }, { status: 500 });
    }

    const interviewById = new Map(
      scopedInterviews.map((interview) => [interview.id, interview])
    );
    const allTopicsWithContext = (topics ?? [])
      .map((topic) => {
        const interview = interviewById.get(topic.interview_id);
        if (!interview) {
          return null;
        }

        return {
          topic: topic.topic,
          summary: topic.summary,
          confidence: topic.confidence,
          interview: {
            company: interview.company,
            role: interview.role,
            date: interview.interview_date,
          },
        };
      })
      .filter((topic) => topic !== null)
      .sort(
        (a, b) =>
          a.interview.date.localeCompare(b.interview.date)
      );

    if (allTopicsWithContext.length === 0) {
      return NextResponse.json(
        {
          error:
            "No extracted topics in the selected scope. Try another filter or add more detailed notes.",
        },
        { status: 400 }
      );
    }

    const scopeNote = roleFilter
      ? ` Focus on patterns relevant to roles similar to "${roleFilter}".`
      : companyFilter
        ? ` Focus on patterns from interviews at companies similar to "${companyFilter}".`
        : "";

    const gemini = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await gemini.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Here is the candidate's interview topic history, oldest to newest:${scopeNote}\n\n${JSON.stringify(
        allTopicsWithContext
      )}`,
      config: {
        systemInstruction: PATTERN_SYSTEM_PROMPT,
        temperature: 0.5,
        responseMimeType: "application/json",
        responseSchema: PREP_INSIGHTS_SCHEMA,
      },
    });

    const content = response.text;
    if (!content) {
      return NextResponse.json(
        { error: "Empty response from Gemini" },
        { status: 502 }
      );
    }

    let parsed: PrepInsights;
    try {
      parsed = JSON.parse(content) as PrepInsights;
    } catch {
      return NextResponse.json(
        { error: "Failed to parse Gemini response" },
        { status: 502 }
      );
    }

    const insights = normalizeInsights(parsed);
    if (!insights) {
      return NextResponse.json(
        { error: "Gemini returned an invalid prep response" },
        { status: 502 }
      );
    }

    return NextResponse.json(insights);
  } catch (error) {
    const { message, status } = toFriendlyAiError(
      error,
      "Couldn't analyze your interview history right now. Please try again."
    );
    return NextResponse.json({ error: message }, { status });
  }
}
