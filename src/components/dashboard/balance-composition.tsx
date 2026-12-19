import { useLocale, useTranslations } from "next-intl";

type Props = { assets: number; liabilities: number; privacy: boolean };

export function BalanceComposition({ assets, liabilities, privacy }: Props) {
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

  return (
    <div
      data-testid="balance-composition"
      className="relative col-span-2 mt-4 flex flex-col gap-2 text-xs tabular-nums"
    >
      <div
        aria-hidden="true"
        className="flex h-1 w-full overflow-hidden rounded-full bg-foreground/10"
      >
        {available && (
          <>
            <span className="flex-1 bg-[var(--gain)]" />
            <span className="bg-[var(--loss)]" style={{ width: `${liabilityShare * 100}%` }} />
          </>
        )}
      </div>
      <dl className="flex justify-between font-medium">
        <div className="flex items-baseline gap-1.5">
          <dt className="sr-only text-muted-foreground lg:not-sr-only">{t("assets")}</dt>
          <dd className="text-[var(--gain-ink)]">{share(assets, liabilities, 1000 - tenths)}</dd>
        </div>
        <div className="flex items-baseline gap-1.5">
          <dt className="sr-only text-muted-foreground lg:not-sr-only">{t("liabilities")}</dt>
          <dd className="text-[var(--loss-ink)]">{share(liabilities, assets, tenths)}</dd>
        </div>
      </dl>
    </div>
  );
}
