import type { ReactNode } from "react";

export function AccountsRow({
  concentration,
  accounts,
}: {
  concentration: ReactNode;
  accounts: ReactNode;
}) {
  return (
    <div
      data-testid="dashboard-accounts-row"
      className="grid grid-cols-1 items-start gap-4 md:gap-8 lg:grid-cols-12 lg:gap-6"
    >
      {/* Preserve the phone reading order and let the holdings list size itself. */}
      {concentration && (
        <div className="min-w-0 lg:col-span-4 lg:col-start-9 lg:row-start-1">{concentration}</div>
      )}
      <div
        className={
          concentration
            ? "min-w-0 lg:col-span-8 lg:col-start-1 lg:row-start-1"
            : "col-span-full min-w-0"
        }
      >
        {accounts}
      </div>
    </div>
  );
}
