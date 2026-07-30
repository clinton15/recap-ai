import { GoogleGenAI, Type } from "@google/genai";
import { NextResponse } from "next/server";
import { toFriendlyAiError } from "@/lib/ai-errors";
import { createClient } from "@/lib/supabase/server";
import type { ExtractedTopicInput } from "@/lib/types";

const EXTRACTION_SYSTEM_PROMPT = `You are an assistant that extracts structured data from a candidate's raw notes about a job interview they just completed. The notes may be messy, informal, and out of order.

Given the raw notes, identify each distinct topic or question that came up in the interview. For each one, provide:
- topic: a short, specific label (e.g. "System Design - Caching Strategy", not just "System Design")
- summary: one sentence on what was asked and how the candidate said it went
- confidence: your best-guess rating 1-5 of how well the candidate handled it, based on their own language (e.g. "I blanked" = 1-2, "I think I nailed it" = 4-5, neutral/unsure phrasing = 3)

Rules:
- Only extract topics that are actually mentioned. Do not invent topics.
- If the notes only mention 1-2 things, return only 1-2 topics.
- If the notes are too vague, return an empty topics array.

Respond ONLY with valid JSON, no markdown fences, no preamble:
{ "topics": [ { "topic": "string", "summary": "string", "confidence": 1 } ] }`;

type ExtractRequestBody = {
  interviewId?: string;
};

type ExtractionResponse = {
  topics: ExtractedTopicInput[];
};

const EXTRACTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    topics: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          topic: { type: Type.STRING },
          summary: { type: Type.STRING },
          confidence: { type: Type.INTEGER, minimum: 1, maximum: 5 },
        },
        required: ["topic", "summary", "confidence"],
      },
    },
  },
  required: ["topics"],
};

function normalizeTopics(topics: ExtractedTopicInput[]): ExtractedTopicInput[] {
  return topics
    .filter(
      (topic) =>
        typeof topic.topic === "string" &&
        topic.topic.trim().length > 0 &&
        typeof topic.summary === "string" &&
        topic.summary.trim().length > 0 &&
        typeof topic.confidence === "number"
    )
    .map((topic) => ({
      topic: topic.topic.trim(),
      summary: topic.summary.trim(),
      confidence: Math.min(5, Math.max(1, Math.round(topic.confidence))),
    }));
}

export async function POST(request: Request) {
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

    const body = (await request.json()) as ExtractRequestBody;
    const interviewId = body.interviewId;

    if (!interviewId) {
      return NextResponse.json(
        { error: "interviewId is required" },
        { status: 400 }
      );
    }

    const { data: interview, error: interviewError } = await supabase
      .from("interviews")
      .select("*")
      .eq("id", interviewId)
      .eq("user_id", user.id)
      .single();

    if (interviewError || !interview) {
      return NextResponse.json(
        { error: "Interview not found" },
        { status: 404 }
      );
    }

    const gemini = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await gemini.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Interview notes for ${interview.role} at ${interview.company}:\n\n${interview.raw_notes}`,
      config: {
        systemInstruction: EXTRACTION_SYSTEM_PROMPT,
        temperature: 0.3,
        responseMimeType: "application/json",
        responseSchema: EXTRACTION_SCHEMA,
      },
    });

    const content = response.text;
    if (!content) {
      return NextResponse.json(
        { error: "Empty response from Gemini" },
        { status: 502 }
      );
    }

    let parsed: ExtractionResponse;
    try {
      parsed = JSON.parse(content) as ExtractionResponse;
    } catch {
      return NextResponse.json(
        { error: "Failed to parse Gemini response" },
        { status: 502 }
      );
    }

    const topics = normalizeTopics(
      Array.isArray(parsed.topics) ? parsed.topics : []
    );

    // Replace any existing rows so retries never append duplicates.
    const { error: deleteError } = await supabase
      .from("extracted_topics")
      .delete()
      .eq("interview_id", interviewId);

    if (deleteError) {
      return NextResponse.json(
        { error: deleteError.message },
        { status: 500 }
      );
    }

    if (topics.length > 0) {
      const { error: insertError } = await supabase
        .from("extracted_topics")
        .insert(
          topics.map((topic) => ({
            interview_id: interviewId,
            topic: topic.topic,
            summary: topic.summary,
            confidence: topic.confidence,
          }))
        );

      if (insertError) {
        return NextResponse.json(
          { error: insertError.message },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({ interviewId, topics });
  } catch (error) {
    const { message, status } = toFriendlyAiError(
      error,
      "Couldn't extract topics right now. Please try again."
    );
    return NextResponse.json({ error: message }, { status });
  }
}
