"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQuery } from "@tanstack/react-query";
import { IconBell, IconMailCheck } from "@tabler/icons-react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "#/components/ui/dialog";
import { Input } from "#/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { friendlyError } from "#/lib/api/friendly-error";
import { getAlertOptions, subscribeToAlerts } from "#/lib/api/careers-controller";
import { useWhyNot } from "#/lib/use-why-not";
import { cn } from "#/lib/utils";

const field = "h-12 rounded-xl border-0 bg-page px-4 text-base shadow-none md:text-[15px]";
const ALL = "all";

/**
 * « Recevoir les nouvelles offres »: an e-mail (and maybe a métier), then a
 * confirmation e-mail. The answer never says whether the address was
 * already signed up.
 */
export function JobAlertDialog({
  slug,
  company,
  open,
  onOpenChange,
}: Readonly<{ slug: string; company: string; open: boolean; onOpenChange: (open: boolean) => void }>) {
  const t = useTranslations("careers.alert");
  const whyNot = useWhyNot();
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState(ALL);
  const options = useQuery({
    queryKey: ["careers-alert-options", slug],
    queryFn: () => getAlertOptions(slug),
    enabled: open,
    staleTime: 5 * 60_000,
  });
  const categories = options.data?.categories ?? [];
  const subscribe = useMutation({
    mutationFn: () =>
      subscribeToAlerts(slug, { email: email.trim(), ...(category === ALL ? {} : { categoryId: category }) }),
  });

  const close = (next: boolean) => {
    onOpenChange(next);
    // Starts again next time, once the dialog has gone.
    if (!next && subscribe.isSuccess) {
      subscribe.reset();
      setEmail("");
      setCategory(ALL);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="w-[calc(100vw-2rem)] max-w-md gap-5 rounded-3xl border-0 bg-card p-6 shadow-soft sm:p-7">
        {subscribe.isSuccess ? (
          <div className="space-y-4">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-chip-green text-chip-green-foreground">
              <IconMailCheck className="size-6" />
            </span>
            <div className="space-y-1.5">
              <DialogTitle className="font-semibold text-xl">{t("sentTitle")}</DialogTitle>
              <DialogDescription className="text-muted-foreground text-sm leading-relaxed">
                {t("sentText", { email: email.trim() })}
              </DialogDescription>
            </div>
            <button
              type="button"
              onClick={() => close(false)}
              className="h-12 w-full rounded-full bg-page font-medium hover:bg-page/70"
            >
              {t("close")}
            </button>
          </div>
        ) : (
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              subscribe.mutate();
            }}
          >
            <div className="space-y-1.5 pr-6">
              <DialogTitle className="font-semibold text-xl">{t("title")}</DialogTitle>
              <DialogDescription className="text-muted-foreground text-sm leading-relaxed">
                {t("text", { company })}
              </DialogDescription>
            </div>
            <label className="block space-y-1.5">
              <span className="font-medium text-sm">{t("email")}</span>
              <Input
                type="email"
                autoComplete="email"
                inputMode="email"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("emailPlaceholder")}
                className={field}
              />
            </label>
            {categories.length > 1 && (
              <div className="space-y-1.5">
                <span className="font-medium text-sm">{t("category")}</span>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className={cn(field, "w-full")} aria-label={t("category")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>{t("allCategories")}</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {subscribe.isError && <p className="text-destructive text-sm">{friendlyError(subscribe.error, t("failed"))}</p>}
            <button
              type="submit"
              disabled={subscribe.isPending || !email.trim()}
              title={whyNot([subscribe.isPending, "wait"], [!email.trim(), "complete"])}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink font-medium text-white hover:bg-ink/90 disabled:opacity-40"
            >
              <IconBell className="size-4" />
              {t("submit")}
            </button>
            <p className="text-center text-muted-foreground text-xs leading-relaxed">{t("privacy")}</p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
