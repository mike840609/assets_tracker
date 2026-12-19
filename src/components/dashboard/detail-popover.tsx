"use client";

import { Popover } from "@base-ui/react/popover";
import { X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function DetailPopover({
  id,
  title,
  trigger,
  children,
  className,
}: {
  id: "market" | "delta" | "periods";
  title: string;
  trigger: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const t = useTranslations("common");
  return (
    <Popover.Root>
      <Popover.Trigger
        data-testid={id + "-trigger"}
        className={cn(
          "relative cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-ring after:absolute after:inset-x-0 after:-inset-y-1",
          className,
        )}
      >
        <span className="sr-only">{title} </span>
        {trigger}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          sideOffset={8}
          className="z-50"
          align={id === "delta" ? "start" : "end"}
        >
          <Popover.Popup className="max-h-(--available-height) w-[min(20rem,calc(100vw-2rem))] overflow-auto rounded-2xl bg-popover p-4 text-sm text-popover-foreground shadow-lg ring-1 ring-border">
            <div className="mb-3 flex items-center justify-between gap-2">
              <Popover.Title className="font-semibold">{title}</Popover.Title>
              <Popover.Close
                aria-label={t("close")}
                className="-m-2 rounded-full p-2 text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" />
              </Popover.Close>
            </div>
            <dl className="space-y-2 text-xs tabular-nums">{children}</dl>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function DetailRow({
  label,
  children,
  separated,
}: {
  label: string;
  children: ReactNode;
  separated?: boolean;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3", separated && "border-t pt-2")}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

export function TaiwanTime({ value }: { value?: string | null }) {
  const locale = useLocale();
  if (!value) return <>—</>;
  return (
    <time dateTime={value}>
      {new Intl.DateTimeFormat(locale, {
        timeZone: "Asia/Taipei",
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date(value))}
    </time>
  );
}
