"use client";

import { Fragment, useRef, useState, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconFileSpreadsheet,
  IconInfoCircle,
  IconMinus,
} from "@tabler/icons-react";
import { Loader } from "lucide-react";
import { toast } from "sonner";

import { Checkbox } from "#/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "#/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { downloadFile } from "#/lib/api/download";
import type { ImportCounts, ImportIssue, ImportRowStatus, RejectedRow, SheetFormat } from "#/lib/api/imports-controller";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { useWhyNot } from "#/lib/use-why-not";
import { cn } from "#/lib/utils";

import { chosenOption, withColumn, withOption, type ColumnMapping, type FieldRow } from "../mapping";
import { baseName, rejectedCsv } from "../rejected-file";

/**
 * « Importer un fichier Excel », whatever is imported. Three steps: drop the
 * file; check the column each field reads (with an example from the file)
 * and each row as it will be imported; import. The backend reads the file
 * each time; the rows it left out can be downloaded to fix and send again.
 */

type Mapping = ColumnMapping;

export type PreviewRow = { line: number; status: ImportRowStatus; issues: ImportIssue[]; extras?: number };
export type SheetPreview<R extends PreviewRow = PreviewRow> = {
  headers: string[];
  /** Each column's first filled cell: « Exemple : Grâce ». */
  samples?: string[];
  mapping: Mapping;
  counts: ImportCounts;
  rows: R[];
  rejected: RejectedRow[];
};
export type SheetResult = { counts: ImportCounts; rejected: RejectedRow[] };

const NONE = "none";

export function SpreadsheetImportDialog<R extends PreviewRow, Result extends SheetResult>({
  open,
  onOpenChange,
  title,
  description,
  fields,
  copy,
  templateUrl,
  preview,
  run,
  onImported,
  rowText,
}: Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  /** The fields, in the order shown (imports.field.<key>), or a choice between sets of them. */
  fields: readonly FieldRow[];
  /** What this import says in its own words. */
  copy: {
    needs: string;
    keepOthers: string;
    start: (count: number) => string;
    done: (count: number) => string;
    doneText: string;
    /** The preview's two columns: who, then how to reach them… */
    columns: [string, string];
    /** The template's and the rejected rows' file name. */
    file: string;
  };
  templateUrl: (format: SheetFormat) => string;
  preview: (file: File, mapping: Mapping | null, keepOthers: boolean) => Promise<SheetPreview<R>>;
  run: (file: File, mapping: Mapping, keepOthers: boolean) => Promise<Result>;
  onImported: (result: Result) => void;
  rowText: (row: R) => { main: string; sub: string };
}>) {
  const t = useTranslations("imports");
  const whyNot = useWhyNot();
  const friendlyError = useFriendlyError();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [data, setData] = useState<SheetPreview<R> | null>(null);
  const [mapping, setMapping] = useState<Mapping | null>(null);
  /** Rabotka's own match on the first read: what a field gets back when shown again. */
  const [suggested, setSuggested] = useState<Mapping>({});
  /** A choice between sets of fields (« Prénom et nom » or « Nom complet »), once made. */
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [keepOthers, setKeepOthers] = useState(true);
  const [result, setResult] = useState<Result | null>(null);
  const [dragging, setDragging] = useState(false);

  const read = useMutation({
    mutationFn: (v: { file: File; mapping: Mapping | null; keepOthers: boolean }) => preview(v.file, v.mapping, v.keepOthers),
    onSuccess: (next, v) => {
      setData(next);
      setMapping(next.mapping);
      if (!v.mapping) setSuggested(next.mapping);
    },
    onError: (err) => {
      toast.error(friendlyError(err, t("previewFailed")));
      // A first read that failed: back to picking a file.
      if (!data) setFile(null);
    },
  });
  const send = useMutation({
    mutationFn: () => run(file as File, mapping as Mapping, keepOthers),
    onSuccess: (done) => {
      setResult(done);
      onImported(done);
    },
    onError: (err) => toast.error(friendlyError(err, t("failed"))),
  });

  const reset = () => {
    setFile(null);
    setData(null);
    setMapping(null);
    setSuggested({});
    setChosen({});
    setResult(null);
    setKeepOthers(true);
    read.reset();
    send.reset();
  };
  const close = () => {
    reset();
    onOpenChange(false);
  };
  const pick = (picked: File | undefined) => {
    if (!picked) return;
    reset();
    setFile(picked);
    read.mutate({ file: picked, mapping: null, keepOthers: true });
  };
  const remap = (next: Mapping, keep = keepOthers) => {
    setMapping(next);
    if (file) read.mutate({ file, mapping: next, keepOthers: keep });
  };
  const busy = read.isPending || send.isPending;
  const ready = data?.counts.ok ?? 0;
  const step = result ? 2 : data ? 1 : 0;

  const issueText = (issue: ImportIssue) =>
    t.has(`issue.${issue.code}` as "issue.other") ? t(`issue.${issue.code}` as "issue.other") : t("issue.other");
  const saveRejected = (rows: RejectedRow[]) => {
    if (!data) return;
    const csv = rejectedCsv(
      data.headers,
      rows,
      (r) => r.issues.map(issueText).join(", "),
      t("reasonHeader"),
    );
    const href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = href;
    a.download = t("rejectedFile", { name: file ? baseName(file.name) : copy.file });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  };
  const template = (format: SheetFormat) =>
    downloadFile(templateUrl(format), `rabotka-modele-${copy.file}.${format}`).catch((err: unknown) =>
      toast.error(friendlyError(err, t("templateFailed"))),
    );

  const fieldRow = (field: string) =>
    data &&
    mapping && (
      <ColumnRow
        key={field}
        label={t(`field.${field}` as "field.email")}
        headers={data.headers}
        samples={data.samples ?? []}
        column={mapping[field] ?? null}
        disabled={busy}
        title={whyNot([busy, "wait"])}
        none={t("notImported")}
        sample={(value) => t("sample", { value })}
        onChange={(column) => remap(withColumn(mapping, field, column))}
      />
    );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (send.isPending) return;
        if (next) onOpenChange(true);
        else close();
      }}
    >
      <DialogContent className="flex max-h-[92svh] w-[calc(100vw-2rem)] max-w-3xl flex-col gap-0 overflow-hidden rounded-3xl border-0 bg-card p-0 shadow-soft">
        <div className="space-y-4 p-6 pb-4">
          <div className="space-y-1.5 pr-8">
            <DialogTitle className="font-semibold text-xl">{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </div>
          <Steps current={step} labels={[t("steps.file"), t("steps.columns"), t("steps.done")]} />
        </div>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 pb-6">
          {result ? (
            <Done
              result={result}
              copy={copy}
              leftOut={t("leftOut", { count: result.rejected.length })}
              download={t("downloadRejected")}
              onDownload={() => saveRejected(result.rejected)}
            />
          ) : !file || (!data && !read.isPending) ? (
            <>
              <button
                type="button"
                onClick={() => input.current?.click()}
                onDragOver={(ev) => {
                  ev.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(ev) => {
                  ev.preventDefault();
                  setDragging(false);
                  pick(ev.dataTransfer.files[0]);
                }}
                className={cn(
                  "flex w-full flex-col items-center gap-2 rounded-2xl px-6 py-12 text-center transition-colors",
                  dragging ? "bg-chip-green ring-2 ring-whatsapp-dark" : "bg-page hover:bg-page/70",
                )}
              >
                <span className="mb-1 flex size-12 items-center justify-center rounded-2xl bg-card">
                  <IconFileSpreadsheet className="size-6 text-muted-foreground" />
                </span>
                <span className="font-medium">{t("pick")}</span>
                <span className="text-muted-foreground text-sm">{t("pickHint")}</span>
              </button>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-page px-4 py-3 text-sm">
                <span className="text-muted-foreground">{t("template")}</span>
                <span className="flex gap-2">
                  {(["xlsx", "csv"] as const).map((format) => (
                    <button
                      key={format}
                      type="button"
                      onClick={() => void template(format)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-card px-3.5 font-medium hover:bg-card/70"
                    >
                      <IconDownload className="size-4" />
                      {format === "xlsx" ? t("templateXlsx") : t("templateCsv")}
                    </button>
                  ))}
                </span>
              </div>
              <Note text={copy.needs} />
            </>
          ) : !data || !mapping ? (
            <div role="status" className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-2xl bg-page text-center">
              <Loader className="size-6 animate-spin text-muted-foreground" />
              <p className="font-medium text-sm">{t("reading")}</p>
              {file && <p className="max-w-full truncate px-6 text-muted-foreground text-xs">{file.name}</p>}
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 rounded-2xl bg-page p-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-chip-green text-chip-green-foreground">
                  <IconFileSpreadsheet className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-sm">{file?.name}</span>
                  <span className="block text-muted-foreground text-xs">
                    {t("fileSummary", { rows: data.counts.total, columns: data.headers.length })}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={busy}
                  title={whyNot([busy, "wait"])}
                  onClick={() => input.current?.click()}
                  className="inline-flex h-9 shrink-0 items-center rounded-full bg-card px-3.5 font-medium text-sm hover:bg-card/70 disabled:opacity-50"
                >
                  {t("change")}
                </button>
              </div>

              <section className="space-y-3">
                <div>
                  <h3 className="font-medium">{t("columns")}</h3>
                  <p className="text-muted-foreground text-sm">{t("columnsHint")}</p>
                </div>
                <ul className="divide-y divide-card overflow-hidden rounded-2xl bg-page">
                  {fields.map((row) => {
                    if (!("either" in row)) return fieldRow(row.key);
                    const option = chosenOption(row, mapping, chosen[row.label]);
                    return (
                      <Fragment key={row.label}>
                        <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
                          <span className="font-medium text-sm">{t(`group.${row.label}` as "group.name")}</span>
                          <div role="radiogroup" aria-label={t(`group.${row.label}` as "group.name")} className="inline-flex rounded-full bg-card p-1">
                            {row.either.map((o) => (
                              <button
                                key={o.key}
                                type="button"
                                role="radio"
                                aria-checked={o.key === option.key}
                                disabled={busy}
                                title={whyNot([busy, "wait"])}
                                onClick={() => {
                                  if (o.key === option.key) return;
                                  setChosen({ ...chosen, [row.label]: o.key });
                                  remap(withOption(mapping, row, o.key, suggested));
                                }}
                                className={cn(
                                  "h-8 rounded-full px-3.5 font-medium text-sm transition-colors disabled:opacity-50",
                                  o.key === option.key ? "bg-ink text-white dark:bg-brand-lime dark:text-[#0f2414]" : "text-muted-foreground hover:text-foreground",
                                )}
                              >
                                {t(`either.${o.key}` as "either.split")}
                              </button>
                            ))}
                          </div>
                        </li>
                        {option.fields.map(fieldRow)}
                      </Fragment>
                    );
                  })}
                </ul>
                <Note text={copy.needs} />
                <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                  <Checkbox
                    checked={keepOthers}
                    disabled={busy}
                    title={whyNot([busy, "wait"])}
                    onCheckedChange={(v) => {
                      setKeepOthers(v === true);
                      remap(mapping, v === true);
                    }}
                    className="size-5 rounded-md"
                  />
                  {copy.keepOthers}
                </label>
              </section>

              <section className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="mr-1 font-medium">{t("preview")}</h3>
                  <Count tone={data.counts.ok > 0 ? "ok" : "duplicate"} text={t("counts.ok", { count: data.counts.ok })} />
                  {data.counts.duplicate > 0 && <Count tone="duplicate" text={t("counts.duplicate", { count: data.counts.duplicate })} />}
                  {data.counts.error > 0 && <Count tone="error" text={t("counts.error", { count: data.counts.error })} />}
                  {read.isPending && <Loader className="size-4 animate-spin text-muted-foreground" />}
                  {data.rejected.length > 0 && (
                    <button
                      type="button"
                      onClick={() => saveRejected(data.rejected)}
                      className="ml-auto inline-flex items-center gap-1 font-medium text-sm underline-offset-4 hover:underline"
                    >
                      <IconDownload className="size-4" />
                      {t("downloadRejected")}
                    </button>
                  )}
                </div>
                <div className={cn("overflow-hidden rounded-2xl bg-page transition-opacity", read.isPending && "opacity-60")}>
                  <div className="grid grid-cols-[3.5rem_minmax(0,1fr)_6.5rem] gap-3 px-4 pt-3 pb-2 text-muted-foreground text-xs sm:grid-cols-[3.5rem_minmax(0,1fr)_minmax(0,1fr)_6.5rem]">
                    <span>{t("table.line")}</span>
                    <span>{copy.columns[0]}</span>
                    <span className="hidden sm:block">{copy.columns[1]}</span>
                    <span className="text-right">{t("table.status")}</span>
                  </div>
                  <ul className="divide-y divide-card">
                    {data.rows.map((row) => {
                      const text = rowText(row);
                      const extras = row.extras ? t("extras", { count: row.extras }) : "";
                      return (
                        <li
                          key={row.line}
                          className="grid grid-cols-[3.5rem_minmax(0,1fr)_6.5rem] items-start gap-3 px-4 py-3 text-sm sm:grid-cols-[3.5rem_minmax(0,1fr)_minmax(0,1fr)_6.5rem]"
                        >
                          <span className="pt-0.5 text-muted-foreground text-xs tabular-nums">{row.line}</span>
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{text.main || "—"}</span>
                            {/* On a phone, the second column goes under the first. */}
                            <span className="block truncate text-muted-foreground text-xs sm:hidden">
                              {[text.sub, extras].filter(Boolean).join(" · ")}
                            </span>
                            {row.issues.length > 0 && (
                              <span
                                className={cn(
                                  "mt-0.5 flex items-center gap-1 text-xs",
                                  row.status === "error" ? "text-chip-amber-foreground" : "text-muted-foreground",
                                )}
                              >
                                {row.status === "error" && <IconAlertTriangle className="size-3.5 shrink-0" />}
                                {row.issues.map(issueText).join(", ")}
                              </span>
                            )}
                          </span>
                          <span className="hidden min-w-0 sm:block">
                            <span className="block truncate">{text.sub || "—"}</span>
                            {extras && <span className="block text-muted-foreground text-xs">{extras}</span>}
                          </span>
                          <span className="flex justify-end">
                            <StatusChip status={row.status} label={t(`status.${row.status}`)} />
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  {data.rows.length < data.counts.total && (
                    <p className="px-4 py-3 text-muted-foreground text-xs">
                      {t("previewOf", { shown: data.rows.length, total: data.counts.total })}
                    </p>
                  )}
                </div>
              </section>
            </>
          )}

          <input
            ref={input}
            type="file"
            accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            className="hidden"
            onChange={(ev) => {
              pick(ev.target.files?.[0]);
              ev.target.value = "";
            }}
          />
        </div>

        {/* Always in sight, whatever the length of the file. */}
        <div className="flex flex-col-reverse gap-3 bg-card px-6 pt-2 pb-5 sm:flex-row sm:items-center sm:justify-end">
          {data && !result && (
            <span className="text-muted-foreground text-sm sm:mr-auto">{t("counts.ok", { count: ready })}</span>
          )}
          <button
            type="button"
            disabled={send.isPending}
            title={whyNot([send.isPending, "wait"])}
            onClick={close}
            className="inline-flex h-11 items-center justify-center rounded-full bg-page px-5 font-medium hover:bg-page/70 disabled:opacity-50"
          >
            {result ? t("close") : t("cancel")}
          </button>
          {data && !result && (
            <button
              type="button"
              disabled={busy || ready === 0}
              title={whyNot([busy, "wait"], [ready === 0, { say: t("nothing") }])}
              onClick={() => send.mutate()}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 font-medium text-white hover:bg-ink/90 disabled:opacity-40"
            >
              {send.isPending && <Loader className="size-4 animate-spin" />}
              {send.isPending ? t("importing") : copy.start(ready)}
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** One field: the column it reads, and what that column holds. */
function ColumnRow({
  label,
  headers,
  samples,
  column,
  disabled,
  title,
  none,
  sample,
  onChange,
}: Readonly<{
  label: string;
  headers: string[];
  samples: string[];
  column: number | null;
  disabled: boolean;
  title?: string;
  none: string;
  sample: (value: string) => string;
  onChange: (column: number | null) => void;
}>) {
  const example = column === null ? "" : (samples[column] ?? "");
  return (
    <li className="grid gap-x-4 gap-y-1.5 px-4 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-center">
      <span className="font-medium text-sm">{label}</span>
      <div className="min-w-0 space-y-1">
        <Select value={column === null ? NONE : String(column)} onValueChange={(v) => onChange(v === NONE ? null : Number(v))}>
          <SelectTrigger
            aria-label={label}
            disabled={disabled}
            title={title}
            className="h-11 w-full rounded-xl border-0 bg-card px-3 shadow-none hover:bg-card/70 dark:bg-card dark:hover:bg-card/70"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              {column === null ? (
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-page">
                  <IconMinus className="size-3 text-muted-foreground" />
                </span>
              ) : (
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-chip-green text-chip-green-foreground">
                  <IconCheck className="size-3" />
                </span>
              )}
              <span className={cn("min-w-0 truncate", column === null && "text-muted-foreground")}>
                <SelectValue />
              </span>
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>{none}</SelectItem>
            {headers.map((h, i) => (
              <SelectItem key={`${i}:${h}`} value={String(i)}>
                {h}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {example && <p className="truncate px-1 text-muted-foreground text-xs">{sample(example)}</p>}
      </div>
    </li>
  );
}

function Steps({ current, labels }: Readonly<{ current: number; labels: string[] }>) {
  return (
    <ol className="flex items-center gap-2 text-sm">
      {labels.map((label, i) => (
        <li key={label} className="flex items-center gap-2">
          {i > 0 && <span aria-hidden className={cn("h-px w-6 sm:w-10", i <= current ? "bg-foreground/40" : "bg-foreground/15")} />}
          <span
            aria-current={i === current ? "step" : undefined}
            className={cn("flex items-center gap-2", i === current ? "font-medium" : "text-muted-foreground")}
          >
            <span
              className={cn(
                "flex size-6 items-center justify-center rounded-full text-xs tabular-nums",
                i < current
                  ? "bg-chip-green text-chip-green-foreground"
                  : i === current
                    ? "bg-ink text-white dark:bg-brand-lime dark:text-[#0f2414]"
                    : "bg-page text-muted-foreground",
              )}
            >
              {i < current ? <IconCheck className="size-3.5" /> : i + 1}
            </span>
            {label}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Note({ text }: Readonly<{ text: string }>) {
  return (
    <p className="flex items-start gap-2 text-muted-foreground text-xs">
      <IconInfoCircle className="mt-px size-4 shrink-0" />
      {text}
    </p>
  );
}

function Count({ tone, text }: Readonly<{ tone: ImportRowStatus; text: string }>) {
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-1 font-medium text-xs",
        tone === "ok" ? "bg-chip-green text-chip-green-foreground" : tone === "error" ? "bg-chip-amber text-chip-amber-foreground" : "bg-page text-muted-foreground",
      )}
    >
      {text}
    </span>
  );
}

function StatusChip({ status, label }: Readonly<{ status: ImportRowStatus; label: string }>) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium text-[11px]",
        status === "ok" ? "bg-chip-green text-chip-green-foreground" : status === "error" ? "bg-chip-amber text-chip-amber-foreground" : "bg-card text-muted-foreground",
      )}
    >
      {label}
    </span>
  );
}

function Done({
  result,
  copy,
  leftOut,
  download,
  onDownload,
}: Readonly<{
  result: SheetResult;
  copy: { done: (count: number) => string; doneText: string };
  leftOut: string;
  download: string;
  onDownload: () => void;
}>): ReactNode {
  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-page px-6 py-10 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-chip-green text-chip-green-foreground">
          <IconCheck className="size-6" />
        </span>
        <p className="font-semibold text-lg">{copy.done(result.counts.ok)}</p>
        {result.counts.ok > 0 && <p className="max-w-md text-muted-foreground text-sm">{copy.doneText}</p>}
      </div>
      {result.rejected.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-chip-amber px-4 py-3 text-chip-amber-foreground text-sm">
          <span className="flex items-center gap-2">
            <IconAlertTriangle className="size-4 shrink-0" />
            {leftOut}
          </span>
          <button type="button" onClick={onDownload} className="inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline">
            <IconDownload className="size-4" />
            {download}
          </button>
        </div>
      )}
    </div>
  );
}
