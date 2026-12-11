"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { externalApplicationsKey } from "#/lib/api/careers-controller";
import {
  candidatesTemplateUrl,
  importCandidates,
  previewCandidatesImport,
  type CandidatesPreview,
} from "#/lib/api/imports-controller";

import type { FieldRow } from "../mapping";
import { SpreadsheetImportDialog } from "./spreadsheet-import-dialog";

/** A name in two columns or in one, then how to reach them. */
const FIELDS: readonly FieldRow[] = [
  {
    label: "name",
    either: [
      { key: "split", fields: ["firstName", "lastName"] },
      { key: "full", fields: ["fullName"] },
    ],
  },
  { key: "email" },
  { key: "phone" },
];

/**
 * « Importer un fichier Excel » on an offer: people the business already has
 * (another ATS, a list) become its candidates, without a CV. Nobody is told.
 */
export function ImportCandidatesDialog({
  offerId,
  offerTitle,
  open,
  onOpenChange,
}: Readonly<{ offerId: string; offerTitle: string; open: boolean; onOpenChange: (open: boolean) => void }>) {
  const t = useTranslations("imports.candidates");
  const queryClient = useQueryClient();
  return (
    <SpreadsheetImportDialog<CandidatesPreview["rows"][number], Awaited<ReturnType<typeof importCandidates>>>
      open={open}
      onOpenChange={onOpenChange}
      title={t("title")}
      description={t("description", { title: offerTitle })}
      fields={FIELDS}
      copy={{
        needs: t("needs"),
        keepOthers: t("keepOthers"),
        start: (count) => t("start", { count }),
        done: (count) => t("done", { count }),
        doneText: t("doneText"),
        columns: [t("columnMain"), t("columnSub")],
        file: t("file"),
      }}
      templateUrl={candidatesTemplateUrl}
      preview={(file, mapping, keepOthers) => previewCandidatesImport(offerId, file, mapping, keepOthers)}
      run={(file, mapping, keepOthers) => importCandidates(offerId, file, mapping, keepOthers)}
      onImported={(result) => {
        if (result.created.length > 0) void queryClient.invalidateQueries({ queryKey: [...externalApplicationsKey, offerId] });
      }}
      rowText={(row) => ({
        main: [row.firstName, row.lastName].filter(Boolean).join(" "),
        sub: [row.email, row.phone].filter(Boolean).join(" · "),
      })}
    />
  );
}
