"use client";

import { IconBrandLinkedinFilled, IconExternalLink } from "@tabler/icons-react";
import { useTranslations } from "next-intl";

import { cn } from "#/lib/utils";

/**
 * A small LinkedIn mark beside a candidate's name: they added their LinkedIn
 * profile. With `link` and the `url` (an application), it opens it. Leave `link` off
 * inside another link (an anchor cannot hold an anchor) and pair the badge
 * with ApplicantLinkedinChip there.
 */
export function LinkedinBadge({
  url = null,
  present = false,
  name,
  link = false,
  className,
}: Readonly<{
  /** The profile link, when the viewer may have it (an application). */
  url?: string | null;
  /** Only that there is one (a search result, which never carries the link). */
  present?: boolean;
  name: string;
  link?: boolean;
  className?: string;
}>) {
  const t = useTranslations("candidates.linkedin");
  if (!url && !present) return null;
  const mark = <IconBrandLinkedinFilled className="size-[18px]" />;
  const base = cn("inline-flex shrink-0 text-[#0a66c2]", className);
  if (link && url) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("openLabel", { name })}
        title={t("openLabel", { name })}
        className={cn(base, "hover:opacity-80")}
      >
        {mark}
      </a>
    );
  }
  return (
    <span role="img" aria-label={t("has")} title={t("has")} className={base}>
      {mark}
    </span>
  );
}

/** « LinkedIn ↗ »: opens the candidate's LinkedIn, for rows whose name is already a link. */
export function ApplicantLinkedinChip({
  url,
  name,
  className,
}: Readonly<{ url: string | null; name: string; className?: string }>) {
  const t = useTranslations("candidates.linkedin");
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("openLabel", { name })}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-card px-3.5 font-medium text-sm hover:bg-card/70",
        className,
      )}
    >
      <IconBrandLinkedinFilled className="size-4 text-[#0a66c2]" />
      {t("open")}
      <IconExternalLink className="size-3.5 text-muted-foreground" />
    </a>
  );
}
