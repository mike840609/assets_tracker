import "server-only";
import { prisma } from "@/lib/prisma";
import { log } from "@/lib/logger";
import { Decimal } from "@/generated/prisma/internal/prismaNamespace";
import { computeDueOccurrences, utcDateOnly } from "./recurring-cash-service";
import { taiwanCalendarDay } from "@/lib/app-day";
import { getFreshExchangeRates, resolveRate } from "./exchange-rate-service";
import { fetchStockPrices, fetchCryptoPrices } from "./price-service";
import { DCA_PRICE_MAX_AGE_MS } from "@/lib/refresh-policy";

class HoldingCurrencyMismatchError extends Error {
  constructor(readonly holdingCurrency: string) {
    super("Holding currency changed before recurring investment materialization");
    this.name = "HoldingCurrencyMismatchError";
  }
}

/**
 * Recurring investments (F6 — dollar-cost averaging).
 *
 * A rule invests a fixed `amount` (in the account's currency) into `symbol`
 * every period. The same daily snapshot cron materializes due rules — **no new
 * cron** — by converting the amount to shares at the run-time price, posting a
 * BUY `HoldingTransaction`, incrementing the holding quantity, and debiting the
 * account's cash balance. The catch-up loop + `(recurringId, occurrenceDate)`
 * unique index mirror the cash-recurring design (see `recurring-cash-service`).
 *
 * Known limitation: catch-up occurrences for missed cron days are priced at the
 * *current* price, not the historical price of each occurrence day. Under
 * normal daily operation each occurrence is same-day, so this only affects
 * recovery after a cron outage.
 *
 * Price and FX are read DIRECTLY from the DB here (not via a cached reader such
 * as `getAllExchangeRates`): the cron writes fresh
 * prices/rates just before this runs but only revalidates the `prices` /
 * `exchange-rates` cache tags afterward, so the cached readers would return
 * pre-refresh values and the buys would use stale price/FX. The FX half of that
 * direct read lives in `exchange-rate-service.getFreshExchangeRates` — the
 * snapshot cron path needs the same map (#640).
 */

/** Resolves a usable market price (value + currency) for the rule's symbol. */
async function resolvePrice(
  symbol: string,
  assetType: string,
  now: Date,
): Promise<{ price: number; currency: string } | null> {
  // Direct read (see file header) so a freshly-refreshed price isn't masked by
  // the still-stale `prices` cache during the cron run.
  const cached = await prisma.priceCache.findUnique({
    where: { symbol },
    select: { price: true, currency: true, updatedAt: true },
  });
  if (cached && Number(cached.price) > 0) {
    // The cron continues past a `partial_success` refresh, so a rate-limited or
    // delisted symbol keeps its previous price. Buying at it would mint a
    // permanently wrong share count — re-fetch instead of trusting the row.
    const ageMs = now.getTime() - cached.updatedAt.getTime();
    if (ageMs <= DCA_PRICE_MAX_AGE_MS) {
      return { price: Number(cached.price), currency: cached.currency };
    }
    log.warn("cron.investment.stale_price", { symbol, ageMs });
  }
  // Brand-new symbol with no holding yet won't be in PriceCache (the cron only
  // refreshes held symbols), and a stale row can't price a buy, so fetch here.
  try {
    const fetched =
      assetType === "CRYPTO" ? await fetchCryptoPrices([symbol]) : await fetchStockPrices([symbol]);
    const result = fetched.get(symbol);
    if (!result || !(result.price > 0)) return null;
    await prisma.priceCache.upsert({
      where: { symbol },
      update: { ...result, updatedAt: new Date() },
      create: { symbol, ...result },
    });
    return { price: result.price, currency: result.currency };
  } catch (error) {
    log.error("cron.investment.price_failed", { symbol, error: String(error) });
    return null;
  }
}

/**
 * Materializes all due recurring investment rules. For each due rule: posts a
 * BUY for the shares bought with `amount` of cash, increments the holding (auto-
 * creating it if needed), and debits the account's cash — all in one atomic
 * `$transaction`. Balance/quantity are scaled by the number of rows actually
 * inserted (`createMany().count`) so an idempotent skip can't double-apply.
 *
 * Every posted row carries `materializedAt` (durable generation provenance) and
 * `cashDebit` (the exact cash it consumed, in the account's currency) so a later
 * delete or resize can reverse the original amount rather than approximate it.
 */
export async function materializeDueInvestments(
  now: Date = new Date(),
  ruleId?: string,
): Promise<{ created: number; rulesProcessed: number }> {
  // Taiwan day, not UTC day — same cutoff as the cash sweep (see app-day.ts).
  const today = taiwanCalendarDay(now);
  const dueRules = await prisma.recurringInvestment.findMany({
    where: {
      isActive: true,
      nextRunDate: { lte: today },
      account: { user: { demoWorkspace: null } },
      ...(ruleId ? { id: ruleId } : {}),
    },
    include: { account: { select: { currency: true, isActive: true } } },
  });
  if (dueRules.length === 0) return { created: 0, rulesProcessed: 0 };

  const rateMap = await getFreshExchangeRates();
  let created = 0;

  for (const rule of dueRules) {
    const { occurrences, nextRunDate } = computeDueOccurrences(rule, today);
    const endUtc = rule.endDate ? utcDateOnly(rule.endDate) : null;
    const stillActive = !endUtc || nextRunDate.getTime() <= endUtc.getTime();

    // An archived account is closed and hidden (no detail page to pause the
    // rule from), so its due occurrences are skipped, not posted. The schedule
    // still advances: unarchiving resumes at the next date instead of
    // back-filling every period it spent archived.
    if (!rule.account.isActive) log.info("cron.investment.skip_archived", { ruleId: rule.id });
    if (occurrences.length === 0 || !rule.account.isActive) {
      await prisma.recurringInvestment.updateMany({
        where: {
          id: rule.id,
          isActive: true,
          nextRunDate: rule.nextRunDate,
          updatedAt: rule.updatedAt,
        },
        data: { nextRunDate, isActive: stillActive },
      });
      continue;
    }

    const priced = await resolvePrice(rule.symbol, rule.assetType, now);
    if (!priced) {
      // No usable price — leave nextRunDate untouched so it retries next run
      // rather than silently posting nothing and advancing past the occurrence.
      log.warn("cron.investment.skip_no_price", { ruleId: rule.id, symbol: rule.symbol });
      continue;
    }

    // amount is in account currency; convert to the price's currency for shares.
    const accountCurrency = rule.account.currency;
    const fxRate = resolveRate(rateMap, accountCurrency, priced.currency);
    if (fxRate === undefined) {
      // Cross-currency rate is genuinely unresolvable (same-currency returns 1).
      // Skip rather than silently assume 1, which would mint a wildly wrong
      // share count and debit cash for a position that's off by the FX factor.
      // nextRunDate is left untouched so it retries once the rate is warmed.
      log.warn("cron.investment.skip_no_rate", {
        ruleId: rule.id,
        from: accountCurrency,
        to: priced.currency,
      });
      continue;
    }
    const amountInPriceCcy = new Decimal(rule.amount).times(fxRate);
    const sharesPerOccurrence = amountInPriceCcy.div(priced.price);

    // Cost basis and net worth interpret transaction prices in the holding's
    // stored currency. Do not post or advance a rule if that currency has
    // drifted from the live price currency; retry after the data is corrected.
    const existingHolding = await prisma.holding.findUnique({
      where: { accountId_symbol: { accountId: rule.accountId, symbol: rule.symbol } },
      select: { currency: true },
    });
    if (existingHolding && existingHolding.currency !== priced.currency) {
      log.warn("cron.investment.currency_mismatch", {
        ruleId: rule.id,
        symbol: rule.symbol,
        holdingCurrency: existingHolding.currency,
        priceCurrency: priced.currency,
      });
      continue;
    }

    try {
      const inserted = await prisma.$transaction(async (tx) => {
        // Reserve this exact rule version before creating a holding or any
        // financial rows. If PATCH changed any mutable field while price/FX
        // resolution was in flight, updatedAt makes this CAS lose cleanly.
        const reservation = await tx.recurringInvestment.updateMany({
          where: {
            id: rule.id,
            isActive: true,
            nextRunDate: rule.nextRunDate,
            updatedAt: rule.updatedAt,
          },
          data: { nextRunDate, isActive: stillActive },
        });
        if (reservation.count === 0) return 0;

        // Ensure the target holding exists (auto-create on first run).
        const holding = await tx.holding.upsert({
          where: { accountId_symbol: { accountId: rule.accountId, symbol: rule.symbol } },
          update: {},
          create: {
            accountId: rule.accountId,
            symbol: rule.symbol,
            name: rule.name,
            assetType: rule.assetType,
            currency: priced.currency,
            quantity: 0,
          },
          select: { id: true, currency: true },
        });

        if (holding.currency !== priced.currency) {
          throw new HoldingCurrencyMismatchError(holding.currency);
        }

        const res = await tx.holdingTransaction.createMany({
          data: occurrences.map((d) => ({
            holdingId: holding.id,
            type: "BUY" as const,
            quantity: sharesPerOccurrence,
            unitPrice: priced.price,
            note: rule.note,
            recurringId: rule.id,
            occurrenceDate: d,
            createdAt: d,
            // Durable provenance (recurringId is SetNull, this is not) plus the
            // exact cash this row removes from the account, in the account's
            // currency: the debit below is `rule.amount` per inserted row. A
            // later delete/resize reverses this stored number instead of
            // recomputing quantity x unitPrice at whatever FX rate applies then.
            materializedAt: now,
            cashDebit: new Decimal(rule.amount),
          })),
          skipDuplicates: true,
        });

        if (res.count > 0) {
          await tx.holding.update({
            where: { id: holding.id },
            data: { quantity: { increment: sharesPerOccurrence.times(res.count) } },
          });
          // Debit the cash that funded the buys, in the account's currency.
          await tx.account.update({
            where: { id: rule.accountId },
            data: { cashBalance: { decrement: new Decimal(rule.amount).times(res.count) } },
          });
        }

        return res.count;
      });
      created += inserted;
      log.info("cron.investment.materialize", {
        ruleId: rule.id,
        symbol: rule.symbol,
        posted: inserted,
      });
    } catch (error) {
      if (error instanceof HoldingCurrencyMismatchError) {
        log.warn("cron.investment.currency_mismatch", {
          ruleId: rule.id,
          symbol: rule.symbol,
          holdingCurrency: error.holdingCurrency,
          priceCurrency: priced.currency,
        });
      } else {
        log.error("cron.investment.materialize_failed", { ruleId: rule.id, error: String(error) });
      }
    }
  }

  return { created, rulesProcessed: dueRules.length };
}

/** Lists an account's recurring investment rules (newest first). */
export function listInvestmentsForAccount(accountId: string) {
  return prisma.recurringInvestment.findMany({
    where: { accountId },
    orderBy: { createdAt: "desc" },
  });
}
