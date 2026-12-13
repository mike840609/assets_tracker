"use client";

import { useState } from "react";
import { UserRound } from "lucide-react";
import { useIsViewportReady } from "@/hooks/use-is-mobile";
import { cn } from "@/lib/utils";
import { usePrivacyMode } from "./privacy-mode-context";

export type AvatarProfile = {
  name?: string | null;
  image?: string | null;
  isDemo: boolean;
};

export function profileName(name: AvatarProfile["name"]) {
  return name?.includes("@") ? "" : (name?.trim() ?? "");
}

export function ProfileAvatar({
  profile,
  compact = false,
}: {
  profile: AvatarProfile;
  compact?: boolean;
}) {
  const { privacyMode } = usePrivacyMode();
  const ready = useIsViewportReady();
  const [failedImage, setFailedImage] = useState<string | null>(null);
  // The saved privacy preference is available only after hydration.
  const generic = !ready || privacyMode || profile.isDemo;
  const image = generic ? null : profile.image;
  const initial = generic ? null : Array.from(profileName(profile.name))[0];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-full bg-primary/10 font-medium text-primary",
        compact ? "size-[26px] border border-border/60 text-xs" : "size-8",
      )}
    >
      {image && image !== failedImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote identity provider avatar
        <img
          src={image}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          onError={() => setFailedImage(image)}
        />
      ) : (
        initial || <UserRound className="size-4" />
      )}
    </span>
  );
}
