import { expect, it } from "vitest";
import { transactionDisplay } from "@/lib/transaction-display";
it.each(["Manual balance update (+1234)", "Quantity changed from 20 to 30"])(
  "hides both quantity and generated note: %s",
  (note) => {
    expect(transactionDisplay(true, "+1234", note)).toEqual({ qty: "***", note: null });
    expect(transactionDisplay(false, "+1234", note)).toEqual({ qty: "+1234", note });
  },
);
