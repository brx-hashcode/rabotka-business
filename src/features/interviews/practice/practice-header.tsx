import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";

import { BusinessLockup } from "#/components/business-lockup";

/**
 * The practice pages' top bar: the brand centred, a round back button on the
 * left (its words said by screen readers and shown on hover).
 */
export function PracticeHeader({ href, label }: Readonly<{ href: string; label: string }>) {
  return (
    <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
      <Link
        href={href}
        aria-label={label}
        title={label}
        className="inline-flex size-11 items-center justify-center justify-self-start rounded-full bg-card text-foreground transition-transform hover:bg-card/70 active:scale-95 motion-reduce:active:scale-100"
      >
        <IconArrowLeft className="size-5" />
      </Link>
      <BusinessLockup />
      <span aria-hidden />
    </header>
  );
}
