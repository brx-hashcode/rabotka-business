import type { ReactNode } from "react";

import { DemoButton, SignUpButton, SignUpTime } from "./demo-button";

/** The lime opening of an inner page: what comes before the title (a way back), title, lead, the two ways in, and a picture. */
export function PageHero({
  title,
  text,
  aside,
  before,
  actions = true,
}: Readonly<{ title: string; text: string; aside?: ReactNode; before?: ReactNode; actions?: boolean }>) {
  return (
    <section className="overflow-hidden bg-header text-header-foreground">
      <div
        className={
          aside
            ? "mx-auto grid w-full max-w-7xl items-center gap-12 px-4 pt-10 pb-16 sm:px-6 md:pt-16 lg:grid-cols-[1fr_1.05fr] lg:gap-16 lg:pb-20"
            : "mx-auto w-full max-w-4xl px-4 pt-12 pb-16 text-center sm:px-6 md:pt-20 lg:pb-20"
        }
      >
        <div className={aside ? "space-y-6" : "mx-auto max-w-3xl space-y-6"}>
          {before}
          <h1 className="hero-title text-4xl sm:text-5xl">{title}</h1>
          <p className="text-header-muted text-lg">{text}</p>
          {actions && (
            <div className="space-y-2.5">
              <div className={aside ? "flex flex-wrap gap-3" : "flex flex-wrap justify-center gap-3"}>
                <DemoButton />
                <SignUpButton />
              </div>
              <SignUpTime className="text-header-muted" />
            </div>
          )}
        </div>
        {aside && <div className="min-w-0 text-foreground">{aside}</div>}
      </div>
    </section>
  );
}
