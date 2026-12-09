/**
 * An offer's posts. `quantity` null: the business did not set a number, so
 * the offer has no limit and stays open until it is closed (the backend's
 * offer-seats.ts says the same).
 */

/** Whether `filled` posts fill the offer; never without a number. */
export function isFull(filled: number, quantity: number | null): boolean {
  return quantity !== null && filled >= quantity;
}

/** Posts filled as a share of the number (0–100); null without a number, so no bar. */
export function filledShare(filled: number, quantity: number | null): number | null {
  if (quantity === null || quantity <= 0) return null;
  return Math.min(100, (filled / quantity) * 100);
}

/** Posts filled, at most the number when there is one. */
export function filledCount(filled: number, quantity: number | null): number {
  return quantity === null ? filled : Math.min(filled, quantity);
}

/** The form's « Nombre de personnes »: empty (no number) or a whole number from 1 to 100. */
export function validPositions(value: string): boolean {
  const v = value.trim();
  return v === "" || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 100);
}
