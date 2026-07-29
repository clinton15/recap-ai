"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { ConfidenceIndicator } from "@/components/confidence-indicator";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import type { ExtractedTopic } from "@/lib/types";
import { cn } from "@/lib/utils";

type TopicCardProps = {
  topic: ExtractedTopic;
};

const CONFIDENCE_OPTIONS = [1, 2, 3, 4, 5] as const;

export function TopicCard({ topic }: TopicCardProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(topic.topic);
  const [summary, setSummary] = useState(topic.summary);
  const [confidence, setConfidence] = useState(topic.confidence);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const busy = saving || deleting;

  function resetForm() {
    setName(topic.topic);
    setSummary(topic.summary);
    setConfidence(topic.confidence);
    setError(null);
  }

  function handleOpenChange(nextOpen: boolean) {
    if (busy) return;
    setOpen(nextOpen);
    if (nextOpen) {
      resetForm();
    } else {
      setError(null);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const trimmedName = name.trim();
    const trimmedSummary = summary.trim();

    if (!trimmedName || !trimmedSummary) {
      setError("Topic name and summary are required.");
      setSaving(false);
      return;
    }

    // Supabase update from the browser — explained below in the chat.
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("extracted_topics")
      .update({
        topic: trimmedName,
        summary: trimmedSummary,
        confidence,
      })
      .eq("id", topic.id);

    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }

    setOpen(false);
    setSaving(false);
    router.refresh();
  }

  async function handleDelete() {
    setDeleting(true);
    setError(null);

    const supabase = createClient();
    const { error: deleteError } = await supabase
      .from("extracted_topics")
      .delete()
      .eq("id", topic.id);

    if (deleteError) {
      setError(deleteError.message);
      setDeleting(false);
      return;
    }

    setOpen(false);
    setDeleting(false);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <CardTitle className="text-base">{topic.topic}</CardTitle>
              <ConfidenceIndicator value={topic.confidence} />
            </div>
            <CardDescription>{topic.summary}</CardDescription>
          </div>
          <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="shrink-0">
                <Pencil className="mr-2 h-3.5 w-3.5" />
                Edit
              </Button>
            </DialogTrigger>
            <DialogContent>
              <form onSubmit={handleSave} className="space-y-5">
                <DialogHeader>
                  <DialogTitle>Edit topic</DialogTitle>
                  <DialogDescription>
                    Correct the AI extraction if the name, summary, or
                    confidence looks wrong.
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor={`topic-name-${topic.id}`} required>
                      Topic name
                    </Label>
                    <Input
                      id={`topic-name-${topic.id}`}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      disabled={busy}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={`topic-summary-${topic.id}`} required>
                      Summary
                    </Label>
                    <Textarea
                      id={`topic-summary-${topic.id}`}
                      value={summary}
                      onChange={(event) => setSummary(event.target.value)}
                      className="min-h-28"
                      disabled={busy}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Confidence</Label>
                    <div
                      className="flex flex-wrap gap-2"
                      role="group"
                      aria-label="Confidence from 1 to 5"
                    >
                      {CONFIDENCE_OPTIONS.map((value) => (
                        <Button
                          key={value}
                          type="button"
                          size="sm"
                          variant={confidence === value ? "default" : "outline"}
                          className={cn("min-w-10")}
                          disabled={busy}
                          onClick={() => setConfidence(value)}
                        >
                          {value}
                        </Button>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      1 = shaky, 5 = solid.
                    </p>
                  </div>
                </div>

                {error && (
                  <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                    {error}
                  </p>
                )}

                <DialogFooter className="gap-2 sm:justify-between">
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={handleDelete}
                    disabled={busy}
                    className="sm:mr-auto"
                  >
                    {deleting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Deleting...
                      </>
                    ) : (
                      <>
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </>
                    )}
                  </Button>
                  <div className="flex flex-col-reverse gap-2 sm:flex-row">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setOpen(false)}
                      disabled={busy}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={busy}>
                      {saving ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        "Save changes"
                      )}
                    </Button>
                  </div>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
    </Card>
  );
}
