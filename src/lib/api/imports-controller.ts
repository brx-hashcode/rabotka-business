import { appConfig } from "#/config";
import { BusinessBaseController } from "./base-controller";

/**
 * « Importer un fichier Excel »: a spreadsheet read by the backend, matched
 * to Rabotka's fields, checked row by row (preview, nothing written), then
 * imported. The file is sent again for the import: nothing is kept between.
 */

/** Why a row is left out: labels in imports.issue.* . */
export type ImportIssue = { code: string; field?: string };
export type ImportCounts = { total: number; ok: number; duplicate: number; error: number };
export type ImportRowStatus = "ok" | "duplicate" | "error";

/** A row left out, its cells as written: offered back as a file to fix. */
export type RejectedRow = { line: number; cells: string[]; issues: ImportIssue[] };

export type CandidateField = "fullName" | "firstName" | "lastName" | "email" | "phone";

export type CandidatesPreview = {
  headers: string[];
  /** Each column's first filled cell: « Exemple : Grâce ». */
  samples: string[];
  /** Field → the column it is read from (0-based), or null. */
  mapping: Record<CandidateField, number | null>;
  counts: ImportCounts;
  /** The first rows (50), each as it would be imported. */
  rows: {
    line: number;
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string | null;
    /** The other columns kept on the card. */
    extras: number;
    status: ImportRowStatus;
    issues: ImportIssue[];
  }[];
  rejected: RejectedRow[];
};

export type CandidatesImported = {
  offerId: string;
  created: { id: string; firstName: string; lastName: string }[];
  counts: ImportCounts;
  rejected: RejectedRow[];
};

/** « Ajouter un CV »: the candidate's fields as they now are. */
export type CvAttached = {
  id: string;
  hasCv: true;
  cvFileName: string;
  cvMimeType: string;
  analysisQueued: boolean;
};

export type SheetFormat = "xlsx" | "csv";

class ImportsController extends BusinessBaseController {
  previewCandidates(offerId: string, file: File, mapping: Record<string, number | null> | null, keepOthers: boolean) {
    return this.post<CandidatesPreview>(
      `/business/me/imports/candidates/${encodeURIComponent(offerId)}/preview`,
      sheetForm(file, mapping, keepOthers),
    );
  }

  importCandidates(offerId: string, file: File, mapping: Record<string, number | null>, keepOthers: boolean) {
    return this.post<CandidatesImported>(
      `/business/me/imports/candidates/${encodeURIComponent(offerId)}`,
      sheetForm(file, mapping, keepOthers),
    );
  }

  attachCv(applicationId: string, file: File) {
    const form = new FormData();
    form.append("file", file);
    return this.post<CvAttached>(`/business/me/external-applications/${encodeURIComponent(applicationId)}/cv`, form);
  }
}

function sheetForm(file: File, mapping: Record<string, number | null> | null, keepOthers: boolean): FormData {
  const form = new FormData();
  form.append("file", file);
  if (mapping) form.append("mapping", JSON.stringify(mapping));
  form.append("keepOthers", keepOthers ? "true" : "false");
  return form;
}

const controller = new ImportsController();

export const previewCandidatesImport = controller.previewCandidates.bind(controller);
export const importCandidates = controller.importCandidates.bind(controller);
export const attachExternalCv = controller.attachCv.bind(controller);

/** The empty file to fill in, as Excel or CSV. */
export const candidatesTemplateUrl = (format: SheetFormat) =>
  `${appConfig.apiUrl}/business/me/imports/candidates/template?format=${format}`;
