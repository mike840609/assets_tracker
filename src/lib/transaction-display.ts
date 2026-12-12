// Server-generated notes repeat raw amounts and before/after quantities.
export function transactionDisplay(privacy: boolean, qty: string, note: string | null | undefined) {
  return privacy ? { qty: "***", note: null } : { qty, note: note ?? null };
}
