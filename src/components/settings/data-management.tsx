"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { backupFilename } from "@/lib/backup-filename";
import { toast } from "sonner";
import {
  DownloadIcon,
  UploadIcon,
  Loader2Icon,
  AlertTriangleIcon,
  CheckCircleIcon,
  CalendarDaysIcon,
  CoinsIcon,
} from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { purgeNavCache } from "@/lib/nav-cache";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const CONFIRMATION_TEXT = "REPLACE";

type ImportPreview = {
  version: string | null;
  exportedAt: string | null;
  baseCurrency: string | null;
  snapshotStart: string | null;
  snapshotEnd: string | null;
  snapshotCurrencies: string[];
  fileName: string;
  fileSize: string;
  accounts: number;
  holdings: number;
  transactions: number;
  snapshots: number;
  goals: number;
  calendarEntries: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function countArray(value: unknown) {
  return Array.isArray(value) ? value.length : 0;
}

function getString(value: unknown) {
  return typeof value === "string" ? value : null;
}

function formatBackupDate(value: string | null, locale: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);
}

async function compressBackup(data: unknown) {
  const json = JSON.stringify(data);
  if (typeof CompressionStream === "undefined") {
    return new Blob([json], { type: "application/json" });
  }

  const stream = new Blob([json], { type: "application/json" })
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  return new Response(stream, { headers: { "Content-Type": "application/gzip" } }).blob();
}

function buildImportPreview(data: unknown, file: File): ImportPreview | null {
  if (!isRecord(data) || !Array.isArray(data.accounts)) return null;

  let holdings = 0;
  let transactions = 0;
  const snapshotDates: string[] = [];
  const snapshotCurrencies = new Set<string>();

  for (const account of data.accounts) {
    if (!isRecord(account)) continue;
    const accountHoldings = Array.isArray(account.holdings) ? account.holdings : [];
    holdings += accountHoldings.length;
    transactions += countArray(account.cashTransactions);

    for (const holding of accountHoldings) {
      if (isRecord(holding)) transactions += countArray(holding.transactions);
    }
  }

  if (Array.isArray(data.snapshots)) {
    for (const snapshot of data.snapshots) {
      if (!isRecord(snapshot)) continue;
      const date = getString(snapshot.date);
      const currency = getString(snapshot.baseCurrency);
      if (date) snapshotDates.push(date);
      if (currency) snapshotCurrencies.add(currency);
    }
  }

  snapshotDates.sort();

  const settings = isRecord(data.settings) ? data.settings : null;
  const baseCurrency = settings ? getString(settings.baseCurrency) : null;

  return {
    version: getString(data.version),
    exportedAt: getString(data.exportedAt),
    baseCurrency,
    snapshotStart: snapshotDates[0] ?? null,
    snapshotEnd: snapshotDates.at(-1) ?? null,
    snapshotCurrencies: Array.from(snapshotCurrencies).sort(),
    fileName: file.name,
    fileSize: formatFileSize(file.size),
    accounts: data.accounts.length,
    holdings,
    transactions,
    snapshots: countArray(data.snapshots),
    goals: countArray(data.goals),
    calendarEntries: countArray(data.calendarEntries),
  };
}

export function DataManagement({ isDemo = false }: { isDemo?: boolean }) {
  return isDemo ? <DemoDataManagement /> : <FormalDataManagement />;
}

function DemoDataManagement() {
  const t = useTranslations("dataManagement");

  return (
    <section className="space-y-3 w-full">
      <h3 className="text-lg font-semibold">{t("title")}</h3>
      <Card>
        <CardContent className="space-y-2 p-4">
          <p className="text-sm font-medium">{t("demoTitle")}</p>
          <p className="text-sm text-muted-foreground">{t("demoDescription")}</p>
          <Link
            href="/login?from=demo"
            className={cn(buttonVariants({ className: "h-11 md:h-8" }))}
          >
            {t("demoAction")}
          </Link>
        </CardContent>
      </Card>
    </section>
  );
}

function FormalDataManagement() {
  const t = useTranslations("dataManagement");
  const locale = useLocale();
  const [isImporting, setIsImporting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [showErrorDialog, setShowErrorDialog] = useState(false);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [parsedImport, setParsedImport] = useState<unknown>(null);
  const [confirmation, setConfirmation] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetImportSelection = () => {
    setShowConfirm(false);
    setSelectedFile(null);
    setImportPreview(null);
    setParsedImport(null);
    setConfirmation("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const formattedExportDate = (() => {
    if (!importPreview?.exportedAt) return t("noExportDate");
    const date = new Date(importPreview.exportedAt);
    if (Number.isNaN(date.getTime())) return t("noExportDate");
    return new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  })();

  const confirmationMatches = confirmation.trim() === CONFIRMATION_TEXT;
  const formattedSnapshotStart = formatBackupDate(importPreview?.snapshotStart ?? null, locale);
  const formattedSnapshotEnd = formatBackupDate(importPreview?.snapshotEnd ?? null, locale);
  const snapshotRange =
    formattedSnapshotStart && formattedSnapshotEnd
      ? formattedSnapshotStart === formattedSnapshotEnd
        ? formattedSnapshotStart
        : t("snapshotRangeValue", { start: formattedSnapshotStart, end: formattedSnapshotEnd })
      : t("noExportDate");
  const snapshotCurrencyList =
    importPreview && importPreview.snapshotCurrencies.length > 0
      ? importPreview.snapshotCurrencies.join(", ")
      : t("unknownVersion");
  const hasMixedSnapshotCurrencies = (importPreview?.snapshotCurrencies.length ?? 0) > 1;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type !== "application/json" && !file.name.endsWith(".json")) {
        toast.error(t("invalidFile"));
        resetImportSelection();
        return;
      }

      try {
        const content = await file.text();
        const parsed = JSON.parse(content);
        const preview = buildImportPreview(parsed, file);

        if (!preview) {
          setImportError(t("invalidBackupDescription"));
          setShowErrorDialog(true);
          resetImportSelection();
          return;
        }

        setSelectedFile(file);
        setParsedImport(parsed);
        setImportPreview(preview);
        setConfirmation("");
        setShowConfirm(true);
      } catch {
        setImportError(t("parseError"));
        setShowErrorDialog(true);
        resetImportSelection();
      }
    }
  };

  const handleImport = async () => {
    if (!selectedFile || !parsedImport || !confirmationMatches) return;

    try {
      setIsImporting(true);
      setShowConfirm(false);
      setImportError(null);

      const backup = await compressBackup(parsedImport);
      const response = await fetch("/api/settings/data", {
        method: "POST",
        headers: { "Content-Type": backup.type },
        body: backup,
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body.error?.message || "Import failed");
      }

      // Every cached page shows the replaced data; none may answer a later load.
      await purgeNavCache();
      setShowSuccessDialog(true);
    } catch (error: unknown) {
      setImportError((error instanceof Error ? error.message : null) || t("importFailed"));
      setShowErrorDialog(true);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <section aria-labelledby="backup-title" className="space-y-3 w-full">
      <h3 id="backup-title" className="text-lg font-semibold text-foreground">
        {t("title")}
      </h3>
      <Card className="overflow-hidden p-0">
        <CardContent className="p-0">
          <ExportBackupRow />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-4">
            <div className="flex-1 space-y-1">
              <p className="text-sm font-medium">{t("import")}</p>
              <p className="text-sm text-muted-foreground">{t("importDescription")}</p>
            </div>
            <div className="flex flex-col gap-2 w-full sm:w-auto">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".json,application/json"
                className="hidden"
              />
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={isImporting}
                className="h-11 md:h-8 w-full min-w-[200px]"
              >
                {isImporting ? (
                  <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <UploadIcon className="mr-2 h-4 w-4" />
                )}
                {t("importButton")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={showConfirm}
        onOpenChange={(open) => {
          if (open) {
            setShowConfirm(true);
          } else if (!isImporting) {
            resetImportSelection();
          }
        }}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangleIcon className="h-5 w-5 text-destructive" />
              {t("confirmImportTitle")}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {t("confirmImportDescription")}
            </DialogDescription>
          </DialogHeader>
          {importPreview && (
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/30 p-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium break-all">{importPreview.fileName}</p>
                  <p className="text-xs text-muted-foreground">
                    {t("backupFileMeta", {
                      size: importPreview.fileSize,
                      version: importPreview.version ?? t("unknownVersion"),
                    })}
                  </p>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-xs text-muted-foreground">{t("exportedAt")}</dt>
                    <dd className="font-medium">{formattedExportDate}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t("accountsCount")}</dt>
                    <dd className="font-medium tabular-nums">{importPreview.accounts}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t("holdingsCount")}</dt>
                    <dd className="font-medium tabular-nums">{importPreview.holdings}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t("transactionsCount")}</dt>
                    <dd className="font-medium tabular-nums">{importPreview.transactions}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t("snapshotsCount")}</dt>
                    <dd className="font-medium tabular-nums">{importPreview.snapshots}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t("goalsCount")}</dt>
                    <dd className="font-medium tabular-nums">{importPreview.goals}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t("calendarEntriesCount")}</dt>
                    <dd className="font-medium tabular-nums">{importPreview.calendarEntries}</dd>
                  </div>
                </dl>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-lg border bg-background p-3">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CoinsIcon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    {t("restoreCurrency")}
                  </div>
                  <p className="mt-1 text-sm font-medium tabular-nums">
                    {importPreview.baseCurrency ?? t("unknownVersion")}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("snapshotCurrencies", { currencies: snapshotCurrencyList })}
                  </p>
                </div>
                <div className="rounded-lg border bg-background p-3">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CalendarDaysIcon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    {t("snapshotRange")}
                  </div>
                  <p className="mt-1 text-sm font-medium">{snapshotRange}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("snapshotCountMeta", { count: importPreview.snapshots })}
                  </p>
                </div>
              </div>
              <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm text-foreground">
                <p>{t("replaceWarning")}</p>
                {hasMixedSnapshotCurrencies && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t("mixedCurrencyNormalization", {
                      currency: importPreview.baseCurrency ?? t("unknownVersion"),
                    })}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="replace-confirmation">{t("typeToConfirmLabel")}</Label>
                <Input
                  id="replace-confirmation"
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  autoComplete="off"
                  autoCapitalize="characters"
                  aria-describedby="replace-confirmation-help"
                  className="h-11 md:h-9"
                />
                <p id="replace-confirmation-help" className="text-xs text-muted-foreground">
                  {t("typeToConfirmHelp", { confirmation: CONFIRMATION_TEXT })}
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={resetImportSelection}
              disabled={isImporting}
              className="h-11 md:h-8"
            >
              {t("cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleImport}
              disabled={!confirmationMatches || isImporting}
              className="h-11 md:h-8"
            >
              {isImporting ? (
                <Loader2Icon className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              {isImporting ? t("replacingData") : t("replaceAllData")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={showErrorDialog}
        onOpenChange={(open) => {
          setShowErrorDialog(open);
          if (!open) {
            setImportError(null);
            resetImportSelection();
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangleIcon className="h-5 w-5" />
              {t("importErrorTitle")}
            </DialogTitle>
            <DialogDescription className="py-2 text-foreground font-medium">
              {importError}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowErrorDialog(false);
                setImportError(null);
                resetImportSelection();
              }}
              className="h-11 md:h-8 w-full sm:w-auto"
            >
              {t("close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-primary">
              <CheckCircleIcon className="h-5 w-5 text-primary" />
              {t("importSuccessTitle")}
            </DialogTitle>
            <DialogDescription className="py-2 text-foreground font-medium">
              {t("importSuccessMessage")}
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
            {t("importSuccessNextStep")}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => window.location.reload()}
              className="h-11 md:h-8"
            >
              {t("stayInSettings")}
            </Button>
            <Button
              // Restore replaces account IDs and all user data. A hard navigation
              // discards the browser's pre-import Router Cache as well.
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              onClick={() => window.location.assign("/")}
              className="h-11 md:h-8"
            >
              {t("reviewDashboard")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function ExportBackupRow() {
  const t = useTranslations("settings");
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const response = await fetch("/api/settings/data");
      if (!response.ok) throw new Error("Export failed");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = backupFilename();
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success(t("privacy.backupStarted"));
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error(error);
      toast.error(t("privacy.backupFailed"));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1">
        <p className="text-sm font-medium">{t("privacy.exportBackup")}</p>
        <p className="max-w-[55ch] text-sm text-muted-foreground">
          {t("privacy.exportBackupDescription")}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={handleExport}
        disabled={isExporting}
        aria-busy={isExporting}
        className="h-11 md:h-8 w-full sm:w-auto sm:min-w-[150px]"
      >
        {isExporting ? (
          <Loader2Icon className="mr-2 size-4 animate-spin" aria-hidden="true" />
        ) : (
          <DownloadIcon className="mr-2 size-4" aria-hidden="true" />
        )}
        {isExporting ? t("privacy.preparingBackup") : t("privacy.exportBackupAction")}
      </Button>
    </div>
  );
}
