import { cn } from "@/lib/utils";

type ConfidenceIndicatorProps = {
  value: number;
  className?: string;
};

export function ConfidenceIndicator({
  value,
  className,
}: ConfidenceIndicatorProps) {
  const score = Math.min(5, Math.max(0, Math.round(value)));

  return (
    <div
      className={cn("flex items-center gap-1.5", className)}
      role="img"
      aria-label={`Confidence ${score} out of 5`}
      title={`Confidence ${score}/5`}
    >
      {Array.from({ length: 5 }, (_, index) => {
        const filled = index < score;
        return (
          <span
            key={index}
            className={cn(
              "h-2.5 w-2.5 rounded-full",
              filled ? "bg-primary" : "bg-slate-200"
            )}
          />
        );
      })}
    </div>
  );
}
