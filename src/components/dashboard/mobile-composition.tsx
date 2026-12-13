import { ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

type Props = { assets: number; liabilities: number; privacy: boolean };

export function MobileComposition({ assets, liabilities, privacy }: Props) {
  const t = useTranslations("netWorthCard");
  const locale = useLocale();
  const total = assets + liabilities;
  const available =
    !privacy && assets >= 0 && liabilities >= 0 && total > 0 && Number.isFinite(total);
  const placeholder = privacy ? "•••" : "—";
  // Round one side only so the two displayed shares add up to 100%.
  const liabilityShare = available ? liabilities / total : 0;
  const tenths = Math.round(liabilityShare * 1000);
  function share(value: number, other: number, rounded: number) {
    if (!available) return placeholder;
    if (value > 0 && rounded === 0) return "<0.1%";
    if (other > 0 && rounded === 1000) return ">99.9%";
    return (rounded / 1000).toLocaleString(locale, { style: "percent", maximumFractionDigits: 1 });
  }

  const debtRatio = available && assets > 0 ? liabilities / assets : null;
  const debtLabel =
    debtRatio === null || !Number.isFinite(debtRatio)
      ? placeholder
      : debtRatio > 0 && debtRatio < 0.0001
        ? "<0.01%"
        : debtRatio.toLocaleString(locale, { style: "percent", maximumFractionDigits: 2 });

  return (
    <details className="group relative col-span-2 mt-2 text-xs tabular-nums md:hidden">
      <summary className="flex min-h-11 cursor-pointer list-none flex-col justify-center gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <span className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 font-medium">
          <span className="text-[var(--gain-ink)]">
            {t("assets")} {share(assets, liabilities, 1000 - tenths)}
          </span>
          <ChevronDown
            aria-hidden="true"
            className="size-4 text-muted-foreground group-open:rotate-180 motion-safe:transition-transform"
          />
          <span className="text-right text-[var(--loss-ink)]">
            {t("liabilities")} {share(liabilities, assets, tenths)}
          </span>
        </span>
        <span
          aria-hidden="true"
          className="flex h-1.5 w-full overflow-hidden rounded-full bg-foreground/10"
        >
          {available && (
            <>
              <span className="flex-1 bg-[var(--gain)]" />
              <span className="bg-[var(--loss)]" style={{ width: `${liabilityShare * 100}%` }} />
            </>
          )}
        </span>
      </summary>
      <div className="mt-1 space-y-1.5 rounded-lg bg-background/60 p-3 leading-relaxed">
        <p className="flex justify-between gap-2 font-semibold">
          <span>{t("debtRatio")}</span>
          <span className="break-all">{debtLabel}</span>
        </p>
        <p className="text-muted-foreground">{t("debtFormula")}</p>
        <p className="text-muted-foreground">{t("shareFormula")}</p>
      </div>
    </details>
  );
}
