import { useId } from "react";
import { AppIcon, APP_ICON_FAVICON_RADIUS } from "./app-icon";

// Both streaming boundaries can be pending before client JS or translations
// are available. React replaces this markup as soon as the shell is ready.
export function AppLaunch() {
  const gradientId = useId();
  return (
    <div
      role="status"
      data-app-launch
      className="pointer-events-none fixed inset-0 grid place-items-center bg-background md:hidden [@media(display-mode:standalone)]:grid"
    >
      <div className="relative">
        <AppIcon
          className="size-16 shadow-lg rounded-xl"
          gradientId={gradientId}
          radius={APP_ICON_FAVICON_RADIUS}
        />
        <span className="absolute top-full mt-3 w-full text-center text-xl font-semibold tracking-tight motion-safe:animate-pulse">
          astt
        </span>
      </div>
    </div>
  );
}
