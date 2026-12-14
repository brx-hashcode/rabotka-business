/** Field → the file's column it is read from (0-based), or null. */
export type ColumnMapping = Record<string, number | null>;

/**
 * A field of an import, or a choice between sets of them (`label` names it
 * in imports.group.*, each option in imports.either.*): a name as « Prénom »
 * and « Nom », or one « Nom complet ».
 */
export type FieldRow = { key: string } | { label: string; either: readonly { key: string; fields: readonly string[] }[] };
type Choice = Extract<FieldRow, { either: unknown }>;

/** `field` read from `column`; a field that read it before reads nothing now. */
export function withColumn(mapping: ColumnMapping, field: string, column: number | null): ColumnMapping {
  const next: ColumnMapping = {};
  for (const [key, at] of Object.entries(mapping)) next[key] = column !== null && at === column ? null : at;
  next[field] = column;
  return next;
}

/** The option shown: the one picked, else the one the file already fills, else the first. */
export function chosenOption(row: Choice, mapping: ColumnMapping, picked?: string) {
  return (
    row.either.find((o) => o.key === picked) ??
    row.either.find((o) => o.fields.some((f) => (mapping[f] ?? null) !== null)) ??
    row.either[0]
  );
}

/**
 * Another option picked: the others' fields read nothing (the backend would
 * prefer them), and its own take back Rabotka's first match when that column
 * is still free.
 */
export function withOption(mapping: ColumnMapping, row: Choice, key: string, suggested: ColumnMapping): ColumnMapping {
  const next: ColumnMapping = { ...mapping };
  for (const o of row.either) for (const f of o.fields) next[f] = null;
  const option = row.either.find((o) => o.key === key);
  for (const f of option?.fields ?? []) {
    const column = suggested[f] ?? null;
    if (column !== null && !Object.values(next).includes(column)) next[f] = column;
  }
  return next;
}
