"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { CompanyAutocomplete } from "@/components/company-autocomplete";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { VoiceNotesButton } from "@/components/voice-notes-button";
import { createClient } from "@/lib/supabase/client";
import type { Interview } from "@/lib/types";

type InterviewFormProps = {
  interview?: Interview;
  companySuggestions?: string[];
};

export function InterviewForm({
  interview,
  companySuggestions = [],
}: InterviewFormProps) {
  const router = useRouter();
  const isEditing = Boolean(interview);
  const [company, setCompany] = useState(interview?.company ?? "");
  const [role, setRole] = useState(interview?.role ?? "");
  const [interviewDate, setInterviewDate] = useState(
    () => interview?.interview_date ?? new Date().toISOString().slice(0, 10)
  );
  const [rawNotes, setRawNotes] = useState(interview?.raw_notes ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // If create succeeds but extract fails, retry extract on the same interview.
  const [createdInterviewId, setCreatedInterviewId] = useState<string | null>(
    null
  );

  async function runExtraction(interviewId: string) {
    const response = await fetch("/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ interviewId }),
    });

    const payload = (await response.json()) as { error?: string };
    if (!response.ok) {
      throw new Error(payload.error ?? "Failed to extract topics.");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("You must be signed in to log an interview.");
      }

      const values = {
        company: company.trim(),
        role: role.trim(),
        interview_date: interviewDate,
        raw_notes: rawNotes.trim(),
      };

      if (isEditing && interview) {
        const { error: updateError } = await supabase
          .from("interviews")
          .update(values)
          .eq("id", interview.id)
          .eq("user_id", user.id);

        if (updateError) {
          throw new Error(updateError.message);
        }

        const notesChanged = values.raw_notes !== interview.raw_notes.trim();
        if (notesChanged) {
          // Extract route clears + replaces topics; no client-side delete needed.
          await runExtraction(interview.id);
        }

        router.push(`/interviews/${interview.id}`);
        router.refresh();
        return;
      }

      let interviewId = createdInterviewId;

      if (interviewId) {
        const { error: updateError } = await supabase
          .from("interviews")
          .update(values)
          .eq("id", interviewId)
          .eq("user_id", user.id);

        if (updateError) {
          throw new Error(updateError.message);
        }
      } else {
        const { data: created, error: insertError } = await supabase
          .from("interviews")
          .insert({ user_id: user.id, ...values })
          .select("id")
          .single();

        if (insertError || !created) {
          throw new Error(insertError?.message ?? "Failed to save interview.");
        }

        interviewId = created.id;
        setCreatedInterviewId(created.id);
      }

      await runExtraction(interviewId);

      router.push(`/interviews/${interviewId}`);
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Something went wrong while saving your interview."
      );
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border bg-white px-6 py-16 text-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <div>
          <p className="font-medium">
            {isEditing ? "Saving your changes..." : "Analyzing your notes..."}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Extracting topics and confidence ratings from this interview.
          </p>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-xl border bg-white p-4 sm:p-6"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="company" required>
            Company
          </Label>
          <CompanyAutocomplete
            id="company"
            value={company}
            onChange={setCompany}
            suggestions={companySuggestions}
            placeholder="Acme"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="role" required>
            Role
          </Label>
          <Input
            id="role"
            value={role}
            onChange={(event) => setRole(event.target.value)}
            placeholder="Frontend Engineer"
            required
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="interview_date" required>
          Interview date
        </Label>
        <Input
          id="interview_date"
          type="date"
          value={interviewDate}
          onChange={(event) => setInterviewDate(event.target.value)}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="raw_notes" required>
          Raw notes
        </Label>
        <Textarea
          id="raw_notes"
          value={rawNotes}
          onChange={(event) => setRawNotes(event.target.value)}
          placeholder="Brain-dump everything that was asked and how it went..."
          className="min-h-48"
          required
        />
        <VoiceNotesButton value={rawNotes} onChange={setRawNotes} />
        {isEditing && (
          <p className="text-xs text-muted-foreground">
            Changing the notes will re-run topic extraction for this interview.
          </p>
        )}
      </div>

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <Button type="submit" className="w-full sm:w-auto">
        {isEditing
          ? "Save changes"
          : createdInterviewId
            ? "Retry extraction"
            : "Save & extract topics"}
      </Button>
    </form>
  );
}
