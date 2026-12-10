"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import { Switch } from "#/components/ui/switch";
import { Textarea } from "#/components/ui/textarea";
import {
  automationsKey,
  getAutomations,
  setAutomations,
  type BusinessAutomations,
} from "#/lib/api/business-controller";
import { PLACEHOLDERS } from "#/lib/api/message-templates-controller";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { useWhyNot } from "#/lib/use-why-not";

/** As long as a message to several candidates (the server's bound). */
const MESSAGE_MAX = 2000;

/**
 * « Automatisations », for the whole organisation, all off until switched
 * on: the « Message de présélection » sent as a candidate is shortlisted,
 * and the « Rappel hebdomadaire » of candidates waiting for an answer.
 * « Refus automatique » is set on each offer, beside its questions.
 */
export function OrganisationAutomations() {
  const t = useTranslations("organisation.automations");
  const whyNot = useWhyNot();
  const friendlyError = useFriendlyError();
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: automationsKey, queryFn: getAutomations });
  // The message being written; null: as saved.
  const [draft, setDraft] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: (body: Partial<BusinessAutomations>) => setAutomations(body),
    onSuccess: (next) => {
      queryClient.setQueryData(automationsKey, next);
      setDraft(null);
      toast.success(t("saved"));
    },
    onError: (err) => toast.error(friendlyError(err, t("saveFailed"))),
  });

  if (!data) return null;
  const editing = draft !== null;
  const messageOn = editing || data.shortlistMessage !== null;
  const text = draft ?? data.shortlistMessage ?? "";

  return (
    <section className="space-y-4 rounded-3xl bg-card p-6">
      <div className="space-y-1">
        <h2 className="font-semibold text-lg">{t("title")}</h2>
        <p className="text-muted-foreground text-sm">{t("intro")}</p>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-page p-4">
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-sm">{t("reminder")}</span>
          <span className="block text-muted-foreground text-xs">{t("reminderHint")}</span>
        </span>
        <Switch
          checked={data.waitingReminder}
          disabled={save.isPending}
          title={whyNot([save.isPending, "wait"])}
          onCheckedChange={(v) => save.mutate({ waitingReminder: v })}
        />
      </label>

      <div className="space-y-3 rounded-2xl bg-page p-4">
        <label className="flex cursor-pointer items-start gap-3">
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-sm">{t("shortlist")}</span>
            <span className="block text-muted-foreground text-xs">{t("shortlistHint")}</span>
          </span>
          <Switch
            checked={messageOn}
            disabled={save.isPending}
            title={whyNot([save.isPending, "wait"])}
            onCheckedChange={(v) => {
              if (v) setDraft(t("shortlistDefault", { prenom: "{prenom}", poste: "{poste}", entreprise: "{entreprise}" }));
              else if (data.shortlistMessage !== null) save.mutate({ shortlistMessage: null });
              else setDraft(null);
            }}
          />
        </label>

        {messageOn && (
          <div className="space-y-2">
            <Textarea
              value={text}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={MESSAGE_MAX}
              rows={5}
              className="min-h-28 rounded-xl border-0 bg-card px-4 py-3 shadow-none"
            />
            <p className="flex flex-wrap gap-x-1.5 text-muted-foreground text-xs">
              <span>{t("replaced")}</span>
              {PLACEHOLDERS.map((p) => (
                <code key={p.token} className="font-medium text-foreground">
                  {p.token}
                </code>
              ))}
              <span>{t("noContact")}</span>
            </p>
            {editing && (
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="h-9 rounded-full px-4 font-medium text-sm hover:bg-card"
                >
                  {t("cancel")}
                </button>
                <button
                  type="button"
                  disabled={!text.trim() || save.isPending}
                  title={whyNot([save.isPending, "wait"], [!text.trim(), "write"])}
                  onClick={() => save.mutate({ shortlistMessage: text })}
                  className="h-9 rounded-full bg-primary px-4 font-medium text-primary-foreground text-sm disabled:opacity-50"
                >
                  {t("save")}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
