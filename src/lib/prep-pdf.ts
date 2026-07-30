import { jsPDF } from "jspdf";
import type { PrepInsights } from "@/lib/types";

type PrepPdfOptions = {
  insights: PrepInsights;
  scopeLabel?: string;
};

function addWrappedSection(
  doc: jsPDF,
  title: string,
  lines: string[],
  y: number,
  pageWidth: number,
  margin: number
) {
  const maxWidth = pageWidth - margin * 2;
  const bottom = doc.internal.pageSize.getHeight() - margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > bottom) {
      doc.addPage();
      y = margin;
    }
  };

  ensureSpace(16);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(title, margin, y);
  y += 8;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);

  if (lines.length === 0) {
    ensureSpace(8);
    doc.setTextColor(100);
    doc.text("None noted for this scope.", margin, y);
    doc.setTextColor(0);
    y += 10;
    return y;
  }

  lines.forEach((line, index) => {
    const wrapped = doc.splitTextToSize(`${index + 1}. ${line}`, maxWidth) as string[];
    ensureSpace(wrapped.length * 6 + 4);
    doc.text(wrapped, margin, y);
    y += wrapped.length * 6 + 4;
  });

  return y + 4;
}

export function downloadPrepPdf({ insights, scopeLabel }: PrepPdfOptions) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const margin = 18;
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = margin;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("Recap — Prep summary", margin, y);
  y += 10;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(
    [
      `Generated ${new Date().toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })}`,
      scopeLabel ? `Scope: ${scopeLabel}` : "Scope: All interviews",
    ],
    margin,
    y
  );
  doc.setTextColor(0);
  y += 16;

  y = addWrappedSection(
    doc,
    "Recurring gaps",
    insights.recurring_gaps,
    y,
    pageWidth,
    margin
  );

  y = addWrappedSection(
    doc,
    "Study priorities",
    insights.study_priorities,
    y,
    pageWidth,
    margin
  );

  y = addWrappedSection(
    doc,
    "Encouraging pattern",
    [insights.one_encouraging_observation],
    y,
    pageWidth,
    margin
  );

  doc.save("recap-prep-summary.pdf");
}
