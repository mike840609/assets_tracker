"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { CLIENT_STORAGE_KEYS, readClientStorage, writeClientStorage } from "@/lib/client-storage";
import { AppIcon } from "./app-icon";

const key = CLIENT_STORAGE_KEYS.switcherShield;
function enabled() {
  try {
    return readClientStorage(window.localStorage, key, ["true", "false"]) !== "false";
  } catch {
    return true;
  }
}
function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener("switcher-shield", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("switcher-shield", cb);
  };
}
export function useSwitcherShield() {
  const checked = useSyncExternalStore(subscribe, enabled, () => true);
  function toggle() {
    try {
      writeClientStorage(window.localStorage, key, String(!checked));
    } catch {
      return;
    }
    window.dispatchEvent(new Event("switcher-shield"));
  }
  return { checked, toggle };
}

export function SwitcherShield() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Apply synchronously. A scheduled React render may run after the OS snapshot.
    const hide = () => {
      el.hidden = !enabled();
    };
    const show = () => {
      el.hidden = true;
    };
    const sync = () => (document.hidden ? hide() : show());
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", sync);
    };
  }, []);
  return (
    <div hidden ref={ref} aria-hidden="true" className="fixed inset-0 z-[2147483647] bg-background">
      <div className="grid h-full place-items-center">
        <AppIcon gradientId="switcher-brand" className="size-16" />
      </div>
    </div>
  );
}
