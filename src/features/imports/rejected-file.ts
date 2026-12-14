import type { RejectedRow } from "#/lib/api/imports-controller";

/**
 * The rows an import left out, as a CSV to fix and send again: the file's
 * own columns, then why each was left out. Written like Rabotka's exports
 * (`;`, a BOM for the accents); a cell Excel would run as a formula starts
 * with an apostrophe.
 */
export function rejectedCsv(headers: string[], rows: RejectedRow[], reason: (row: RejectedRow) => string, reasonHeader: string): string {
  const lines = [[...headers, reasonHeader], ...rows.map((r) => [...headers.map((_, i) => r.cells[i] ?? ""), reason(r)])];
  return `﻿${lines.map((cells) => cells.map(csvCell).join(";")).join("\r\n")}\r\n`;
}

function csvCell(value: string): string {
  const text = /^\+[\d\s]+$/.test(value) || !/^[=+\-@\t\r]/.test(value) ? value : `'${value}`;
  return /[;"\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** The file's name without its extension, for the rejected rows' file. */
export function baseName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "") || "import";
}
