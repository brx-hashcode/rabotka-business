import { cn } from "#/lib/utils";

/** « 01 », a title, a sentence: one reason or benefit in a row of them. */
export function NumberedCard({
  n,
  title,
  text,
  className,
}: Readonly<{ n: number; title: string; text: string; className?: string }>) {
  return (
    <div className={cn("space-y-3 rounded-3xl p-6", className)}>
      <span className="font-semibold text-muted-foreground text-xs tabular-nums">{String(n).padStart(2, "0")}</span>
      <h3 className="font-semibold text-lg">{title}</h3>
      <p className="text-muted-foreground text-sm">{text}</p>
    </div>
  );
}
