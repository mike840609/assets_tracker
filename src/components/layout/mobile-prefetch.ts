type Connection = {
  saveData?: boolean;
  effectiveType?: string;
};

export function allowsPrefetch(connection?: Connection) {
  return !connection?.saveData && (!connection?.effectiveType || connection.effectiveType === "4g");
}

export function canWarmMobileRoutes() {
  return (
    document.visibilityState === "visible" &&
    navigator.onLine &&
    window.matchMedia("(max-width: 767px)").matches &&
    allowsPrefetch((navigator as Navigator & { connection?: Connection }).connection)
  );
}

// Wait for the homepage's first render and number animation. Let the browser
// skip optional work altogether if it can't find an idle period.
export function scheduleMobilePrefetch(warm: () => void) {
  let idle: number | undefined;
  const run = () => {
    if (canWarmMobileRoutes()) warm();
  };
  const timer = window.setTimeout(() => {
    if (!canWarmMobileRoutes()) return;
    if (window.requestIdleCallback) idle = window.requestIdleCallback(run);
    else run();
  }, 1200);

  return () => {
    window.clearTimeout(timer);
    if (idle !== undefined) window.cancelIdleCallback(idle);
  };
}
