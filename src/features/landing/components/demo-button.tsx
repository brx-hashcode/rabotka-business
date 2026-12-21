import { IconArrowRight } from "@tabler/icons-react";
import { useTranslations } from "next-intl";

import { LocalLink as Link } from "#/components/local-link";
import { Button } from "#/components/ui/button";
import { cn } from "#/lib/utils";
import { STEPS } from "#/features/sign-up/steps";
import { DEMO_HREF, SIGN_UP_HREF } from "../content";

/** « Demander une démo », the site's first call to action. */
export function DemoButton({ className, label }: Readonly<{ className?: string; label?: string }>) {
  const t = useTranslations("site.buttons");
  return (
    <Button
      variant="ghost"
      size="xl"
      render={<Link href={DEMO_HREF} />}
      className={cn("rounded-full bg-cta px-6 text-cta-foreground hover:bg-cta/90 hover:text-cta-foreground", className)}
    >
      {label ?? t("demo")}
      <IconArrowRight />
    </Button>
  );
}

/** « Ouvrir un compte », the second way in, beside the demo. */
export function SignUpButton({ className, label }: Readonly<{ className?: string; label?: string }>) {
  const t = useTranslations("site.buttons");
  return (
    <Button
      variant="ghost"
      size="xl"
      render={<Link href={SIGN_UP_HREF} />}
      className={cn("rounded-full bg-cta-soft/70 px-6 text-cta-soft-foreground hover:bg-cta-soft hover:text-cta-soft-foreground", className)}
    >
      {label ?? t("signUp")}
    </Button>
  );
}

/**
 * About how long the sign-up takes, start to finish (account, code, company,
 * documents, review), with the documents at hand.
 */
export const SIGN_UP_MINUTES = 5;

/** « Ouverture de compte : 5 étapes, environ 5 min. »: what « Ouvrir un compte » asks of them. */
export function SignUpTime({ className }: Readonly<{ className?: string }>) {
  const t = useTranslations("site.buttons");
  return <p className={cn("text-sm", className)}>{t("signUpTime", { steps: STEPS.length, minutes: SIGN_UP_MINUTES })}</p>;
}
