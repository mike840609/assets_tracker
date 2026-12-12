"use client";

import { AccountReturnProvider } from "./account-return";
import { usePullToRefreshContext } from "./pull-to-refresh-context";

export function MobileMainShell({ children }: { children: React.ReactNode }) {
  const { registerMainRef } = usePullToRefreshContext();

  return (
    <AccountReturnProvider>
      <main
        className="relative w-full flex-1 overflow-y-auto overflow-x-hidden pb-[calc(4.25rem+1rem+env(safe-area-inset-bottom))] md:pb-0"
        ref={registerMainRef}
      >
        {children}
      </main>
    </AccountReturnProvider>
  );
}
