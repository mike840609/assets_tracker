/**
 * Shared helpers for comma-masked numeric text inputs (cash balances, quantities,
 * cost bases). Several account/holding forms render amounts as the user types with
 * thousands separators; these keep that masking and the inverse parse in one place
 * so the fiddly regex doesn't drift between copies.
 */

/**
 * Live thousands-separator mask for a numeric input value. Strips any existing
 * grouping commas, rejects non-numeric input by returning `null` (the caller
 * should ignore that keystroke and leave state unchanged), and otherwise regroups
 * the integer part while preserving an in-progress decimal (e.g. "1234." → "1,234.").
 */
export function maskAmountInput(value: string): string | null {
  const raw = value.replace(/,/g, "");
  if (raw !== "" && !/^\d*\.?\d*$/.test(raw)) return null;
  if (!raw) return "";
  const [intPart, decPart] = raw.split(".");
  const formatted = (intPart || "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return decPart !== undefined ? `${formatted}.${decPart}` : formatted;
}

/** Parse a comma-masked amount input value into a number (`NaN` if blank/invalid). */
export function parseAmountInput(value: string): number {
  return parseFloat(value.replace(/,/g, ""));
}

/**
 * Format a parsed number for display in a masked amount input (en-US thousands
 * grouping). Mirrors the inverse of {@link maskAmountInput} for the blur/normalize
 * step that re-renders a validated number with grouping separators.
 */
export function formatAmountInput(value: number, maxFractionDigits = 2): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: maxFractionDigits }).format(value);
}

/**
 * Fraction digits for holding quantity and unit-price inputs. `Holding.quantity`
 * and `HoldingTransaction.unitPrice` are stored as Decimal(28, 8), so the input
 * keeps all 8 places. With fewer, a crypto quantity such as 0.12345678 BTC (or a
 * unit price such as 0.00001234) is rounded when the field is re-rendered, and
 * the rounded number is what gets saved.
 */
const HOLDING_AMOUNT_FRACTION_DIGITS = 8;

/** {@link formatAmountInput} at the scale holding quantities and unit prices are stored with. */
export function formatHoldingAmountInput(value: number): string {
  return formatAmountInput(value, HOLDING_AMOUNT_FRACTION_DIGITS);
}

export function parseQuickAddUnitPrice(value: string): { value?: number; error?: "invalid" } {
  const normalized = value.replace(/,/g, "").trim();
  if (!normalized) return { value: undefined };
  const parsed = parseAmountInput(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) return { error: "invalid" };
  return { value: parsed };
}
