"use client";

import { useEffect } from "react";
import Link from "next/link";
import { captureException } from "../../instrumentation-client";
import { useTranslations } from "next-intl";
import { AlertTriangle } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { purgeNavCache } from "@/lib/nav-cache";

export default function MainError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const t = useTranslations("errors");

  useEffect(() => {
    captureException(error, {
      tags: { boundary: "main" },
      extra: { digest: error.digest },
    });
    // eslint-disable-next-line no-console
    console.error(error);
    // The service worker may have stored this render as the page's latest copy,
    // and an in-place refresh never clears an error boundary; it must not answer
    // a later launch.
    void purgeNavCache();
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-12 text-center md:gap-6 md:py-24 animate-in fade-in zoom-in-95 motion-normal">
      <div className="rounded-full bg-destructive/10 p-8 shadow-sm">
        <AlertTriangle className="size-10 text-destructive" aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <h2 className="text-2xl font-bold tracking-tight">{t("title")}</h2>
        <p className="max-w-md text-sm text-muted-foreground">{t("description")}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        {/* retry refetches; reset would re-render the same failed data. */}
        <Button onClick={() => retry()}>{t("retry")}</Button>
        <Link href="/" className={cn(buttonVariants({ variant: "outline" }))}>
          {t("backHome")}
        </Link>
      </div>
    </div>
  );
}
