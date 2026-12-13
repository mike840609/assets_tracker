"use client";

import { useId, useState, useEffect, useRef, useCallback } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatAmountInput } from "@/lib/amount-input";
import { HoldingSearch } from "./holding-search";
import type { SearchResult } from "./holding-search";
import {
  buildOccSymbol,
  formatOptionLabel,
  formatOptionShort,
  formatStrike,
  parseOccSymbol,
  tryParseOccSymbol,
  type OptionSide,
} from "@/lib/options";

function fmtExp(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

type ChainContract = {
  contractSymbol: string;
  strike: number;
  lastPrice: number | null;
  bid: number | null;
  ask: number | null;
};

type ChainResponse = {
  underlying: string;
  expirations: string[];
  chains: Record<string, { calls: ChainContract[]; puts: ChainContract[] }>;
};

type SubmitPayload = {
  symbol: string;
  name: string;
  quantity: number;
  assetType: "OPTION";
  currency: "USD";
  unitPrice?: number;
};

interface OptionBuilderProps {
  loading: boolean;
  onSubmit?: (payload: SubmitPayload) => Promise<void>;
  /** When provided, called instead of onSubmit — lets the parent handle submission (e.g. account selection). */
  onConfigure?: (payload: SubmitPayload) => void;
  onCancel: () => void;
}

export function OptionBuilder({ loading, onSubmit, onConfigure, onCancel }: OptionBuilderProps) {
  const t = useTranslations("optionBuilder");
  const quickAddT = useTranslations("quickAddHolding");
  // Links each <Label> to its control so the visible text is the accessible name.
  const fieldId = useId();
  const [underlying, setUnderlying] = useState("");
  const [chain, setChain] = useState<ChainResponse | null>(null);
  const [chainLoading, setChainLoading] = useState(false);
  const [chainError, setChainError] = useState<string | null>(null);
  const [failedExpirations, setFailedExpirations] = useState<Set<string>>(new Set());

  const [expiration, setExpiration] = useState("");
  const [side, setSide] = useState<OptionSide>("CALL");
  const [strike, setStrike] = useState<string>("");
  const [quantity, setQuantity] = useState("");
  const [quantityError, setQuantityError] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [unitPriceError, setUnitPriceError] = useState("");

  function handleQuantityChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/,/g, "");
    if (raw !== "" && !/^\d*$/.test(raw)) return;
    setQuantityError("");
    if (!raw) {
      setQuantity("");
      return;
    }
    setQuantity(raw.replace(/\B(?=(\d{3})+(?!\d))/g, ","));
  }

  function handleQuantityBlur() {
    const val = quantity.replace(/,/g, "");
    if (!val) {
      setQuantityError("");
      return;
    }
    const parsed = parseInt(val, 10);
    if (isNaN(parsed) || parsed <= 0) {
      setQuantityError(t("invalidQuantity"));
      return;
    }
    setQuantityError("");
    setQuantity(formatAmountInput(parsed, 0));
  }

  function handleUnitPriceChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/,/g, "");
    if (raw !== "" && !/^\d*\.?\d*$/.test(raw)) return;
    setUnitPriceError("");
    if (!raw) {
      setUnitPrice("");
      return;
    }
    const [whole, decimal] = raw.split(".");
    const formattedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    setUnitPrice(decimal === undefined ? formattedWhole : `${formattedWhole}.${decimal}`);
  }

  function handleUnitPriceBlur() {
    const val = unitPrice.replace(/,/g, "");
    if (!val) {
      setUnitPriceError("");
      return;
    }
    const parsed = Number(val);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setUnitPriceError(quickAddT("invalidUnitPrice"));
      return;
    }
    setUnitPriceError("");
    setUnitPrice(formatAmountInput(parsed, 6));
  }

  const [showSearch, setShowSearch] = useState(false);
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteValue, setPasteValue] = useState("");
  const [pasteError, setPasteError] = useState<string | null>(null);

  const fetchChain = useCallback(
    async (symbol: string) => {
      setChainLoading(true);
      setChainError(null);
      try {
        const res = await fetch(`/api/options/chain?symbol=${encodeURIComponent(symbol)}`);
        const { data }: { data: ChainResponse } = await res.json();
        setChain(data);
        if (data.expirations.length === 0) {
          setChainError(t("noChain", { symbol }));
          return;
        }
        const firstLoaded = data.expirations.find((exp) => data.chains[exp]);
        const firstExp = firstLoaded ?? data.expirations[0] ?? "";
        setExpiration(firstExp);
        const firstChainBlock = firstExp ? data.chains[firstExp] : undefined;
        const firstStrike = firstChainBlock?.calls[0]?.strike;
        setStrike(firstStrike !== undefined ? String(firstStrike) : "");
      } catch {
        setChainError(t("loadChainFailed", { symbol }));
      } finally {
        setChainLoading(false);
      }
    },
    [t],
  );

  // Lazy-load chain data when user picks an expiration not yet fetched.
  useEffect(() => {
    if (!chain || !expiration) return;
    if (chain.chains[expiration]) return;
    if (failedExpirations.has(expiration)) return;
    const sym = chain.underlying;
    const exp = expiration;
    fetch(`/api/options/chain?symbol=${encodeURIComponent(sym)}&date=${exp}`)
      .then((r) => r.json())
      .then(({ data }: { data: ChainResponse }) => {
        if (data.chains[exp]) {
          setChain((prev) =>
            prev ? { ...prev, chains: { ...prev.chains, ...data.chains } } : null,
          );
        } else {
          setFailedExpirations((prev) => new Set(prev).add(exp));
        }
      })
      .catch((err) => {
        // eslint-disable-next-line no-console
        console.error("Chain fetch error:", err);
        setFailedExpirations((prev) => new Set(prev).add(exp));
      });
  }, [chain, expiration, failedExpirations]);

  const expChainLoading =
    !!chain && !!expiration && !chain.chains[expiration] && !failedExpirations.has(expiration);

  // Read latest strike via a ref so the validation effect below doesn't re-run on every keystroke.
  const strikeRef = useRef(strike);
  useEffect(() => {
    strikeRef.current = strike;
  });

  // When expiration or side changes, reset strike if the current one is no longer valid.
  useEffect(() => {
    if (!chain || !expiration) return;
    const block = chain.chains[expiration];
    if (!block) return;
    const arr = side === "CALL" ? block.calls : block.puts;
    if (arr.length === 0) return;
    const stillValid = arr.some((c) => String(c.strike) === strikeRef.current);
    if (!stillValid) {
      const middle = arr[Math.floor(arr.length / 2)];
      setStrike(String(middle.strike));
    }
  }, [chain, expiration, side]);

  function loadChain(sym: string) {
    const cleaned = sym.trim().toUpperCase();
    if (!cleaned || cleaned === chain?.underlying) return;
    setUnderlying(cleaned);
    void fetchChain(cleaned);
  }

  function handleUnderlyingKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      loadChain(underlying);
    }
  }

  function handleUnderlyingSearch(r: SearchResult) {
    setShowSearch(false);
    setUnderlying(r.symbol);
    void fetchChain(r.symbol);
  }

  function handlePaste(e: React.SyntheticEvent) {
    e.preventDefault();
    setPasteError(null);
    const trimmed = pasteValue.trim().toUpperCase();
    try {
      const parsed = parseOccSymbol(trimmed);
      setUnderlying(parsed.underlying);
      const expIso = parsed.expiration.toISOString().slice(0, 10);
      setExpiration(expIso);
      setSide(parsed.optionType);
      setStrike(String(parsed.strike));
      setChain({
        underlying: parsed.underlying,
        expirations: [expIso],
        chains: {
          [expIso]: {
            calls:
              parsed.optionType === "CALL"
                ? [
                    {
                      contractSymbol: trimmed,
                      strike: parsed.strike,
                      lastPrice: null,
                      bid: null,
                      ask: null,
                    },
                  ]
                : [],
            puts:
              parsed.optionType === "PUT"
                ? [
                    {
                      contractSymbol: trimmed,
                      strike: parsed.strike,
                      lastPrice: null,
                      bid: null,
                      ask: null,
                    },
                  ]
                : [],
          },
        },
      });
      setPasteMode(false);
      setPasteValue("");
    } catch (err) {
      setPasteError(err instanceof Error ? err.message : t("invalidOccSymbol"));
    }
  }

  function dispatchPayload(payload: SubmitPayload) {
    if (onConfigure) {
      onConfigure(payload);
    } else if (onSubmit) {
      void onSubmit(payload);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!underlying || !expiration || !strike || !quantity) return;
    const strikeNum = Number(strike);
    if (!Number.isFinite(strikeNum) || strikeNum <= 0) return;
    const qty = parseInt(quantity.replace(/,/g, ""), 10);
    if (!Number.isFinite(qty) || qty <= 0) return;
    const normalizedUnitPrice = unitPrice.replace(/,/g, "").trim();
    const parsedUnitPrice = Number(normalizedUnitPrice);
    if (normalizedUnitPrice && (!Number.isFinite(parsedUnitPrice) || parsedUnitPrice <= 0)) {
      setUnitPriceError(quickAddT("invalidUnitPrice"));
      return;
    }
    try {
      const occ = buildOccSymbol({
        underlying,
        expiration: new Date(`${expiration}T00:00:00.000Z`),
        optionType: side,
        strike: strikeNum,
      });
      const parsed = parseOccSymbol(occ);
      dispatchPayload({
        symbol: occ,
        name: formatOptionLabel(parsed),
        quantity: qty,
        assetType: "OPTION",
        currency: "USD",
        ...(normalizedUnitPrice ? { unitPrice: parsedUnitPrice } : {}),
      });
    } catch {
      // invalid inputs — buildOccSymbol threw
    }
  }

  // Derived chain data for current expiration + side
  const currentBlock = chain && expiration ? chain.chains[expiration] : undefined;
  const strikesForSide: ChainContract[] = currentBlock
    ? side === "CALL"
      ? currentBlock.calls
      : currentBlock.puts
    : [];
  const selectedContract = strikesForSide.find((c) => String(c.strike) === strike);

  // OCC preview
  const previewOcc = (() => {
    if (!underlying || !expiration || !strike) return "";
    const n = Number(strike);
    if (!Number.isFinite(n) || n <= 0) return "";
    try {
      return buildOccSymbol({
        underlying,
        expiration: new Date(`${expiration}T00:00:00.000Z`),
        optionType: side,
        strike: n,
      });
    } catch {
      return "";
    }
  })();
  const previewParsed = previewOcc ? tryParseOccSymbol(previewOcc) : null;

  const ask = selectedContract?.ask ?? null;
  const qtyNum = parseInt(quantity.replace(/,/g, ""), 10);
  const previewCost =
    ask !== null && Number.isFinite(qtyNum) && qtyNum > 0 ? ask * qtyNum * 100 : null;

  const parsedUnitPrice = unitPrice ? Number(unitPrice.replace(/,/g, "")) : undefined;
  const canSubmit =
    !loading &&
    !!underlying &&
    !!expiration &&
    !!strike &&
    !!quantity &&
    parseInt(quantity.replace(/,/g, ""), 10) > 0 &&
    !unitPriceError &&
    (parsedUnitPrice === undefined || parsedUnitPrice > 0);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* ── Underlying ── */}
      <div className="space-y-2">
        <Label htmlFor={`${fieldId}-underlying`}>{t("underlyingSymbol")}</Label>
        {showSearch ? (
          <div className="space-y-2">
            <HoldingSearch
              onSelect={handleUnderlyingSearch}
              label={t("searchUnderlying")}
              placeholder={t("placeholderUnderlying")}
              autoFocus
            />
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowSearch(false)}>
              {t("cancel")}
            </Button>
          </div>
        ) : (
          <div className="flex gap-2">
            <Input
              id={`${fieldId}-underlying`}
              value={underlying}
              onChange={(e) =>
                setUnderlying(e.target.value.toUpperCase().replace(/[^A-Z0-9.\-]/g, ""))
              }
              onKeyDown={handleUnderlyingKeyDown}
              placeholder={t("placeholderUnderlying")}
              autoFocus={!chain}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={() => loadChain(underlying)}
              disabled={!underlying || chainLoading}
            >
              {t("load")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="shrink-0"
              onClick={() => setShowSearch(true)}
            >
              {t("search")}
            </Button>
          </div>
        )}

        {chainLoading && <p className="text-xs text-muted-foreground">{t("loadingChain")}</p>}
        {chainError && <p className="text-xs text-destructive">{chainError}</p>}
      </div>

      {/* ── Expiration dropdown (shown once chain is loaded) ── */}
      {chain && chain.expirations.length > 0 && (
        <div className="space-y-2">
          <Label htmlFor={`${fieldId}-expiration`}>{t("expiration")}</Label>
          <Select value={expiration} onValueChange={(v) => v && setExpiration(v)}>
            <SelectTrigger id={`${fieldId}-expiration`} className="w-full">
              <SelectValue>{expiration ? fmtExp(expiration) : t("selectExpiration")}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {chain.expirations.map((exp) => (
                <SelectItem key={exp} value={exp}>
                  {fmtExp(exp)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* ── Call / Put ── */}
      <div className="space-y-2">
        <Label>{t("type")}</Label>
        <Tabs value={side} onValueChange={(v) => v && setSide(v as OptionSide)}>
          <TabsList>
            <TabsTrigger value="CALL">{t("call")}</TabsTrigger>
            <TabsTrigger value="PUT">{t("put")}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* ── Strike dropdown (shown once expiration chain data is loaded) ── */}
      {chain && expiration && (
        <div className="space-y-2">
          <Label htmlFor={`${fieldId}-strike`}>{t("strike")}</Label>
          {expChainLoading ? (
            <p className="text-sm text-muted-foreground">{t("loadingStrikes")}</p>
          ) : strikesForSide.length === 0 ? (
            <p className="text-sm text-destructive">{t("noStrikes")}</p>
          ) : (
            <Select
              value={strike}
              onValueChange={(v) => {
                if (v) setStrike(v);
              }}
            >
              <SelectTrigger id={`${fieldId}-strike`} className="w-full">
                <SelectValue>
                  {strike ? `$${formatStrike(Number(strike))}` : t("selectStrike")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {strikesForSide.map((c) => {
                  const askLabel = c.ask !== null ? t("askLabel", { price: c.ask.toFixed(2) }) : "";
                  return (
                    <SelectItem key={c.contractSymbol} value={String(c.strike)}>
                      ${formatStrike(c.strike)}
                      {askLabel}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          )}
        </div>
      )}

      {/* ── Placeholder when chain not yet loaded ── */}
      {!chain && !chainLoading && (
        <p className="text-xs text-muted-foreground">
          {t.rich("loadHint", { b: (chunks) => <strong>{chunks}</strong> })}
        </p>
      )}

      {/* ── Quantity ── */}
      <div className="space-y-2">
        <Label htmlFor={`${fieldId}-contracts`} className="text-base font-medium">
          {t("numContracts")}
        </Label>
        <Input
          id={`${fieldId}-contracts`}
          type="text"
          inputMode="numeric"
          value={quantity}
          onChange={handleQuantityChange}
          onBlur={handleQuantityBlur}
          placeholder={t("placeholderContracts")}
          className="text-lg h-12"
        />
        {quantityError && <p className="text-xs text-destructive">{quantityError}</p>}
        <p className="text-xs text-muted-foreground">{t("contractNote")}</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${fieldId}-unit-price`}>{quickAddT("labelUnitPrice")}</Label>
        <Input
          id={`${fieldId}-unit-price`}
          type="text"
          inputMode="decimal"
          value={unitPrice}
          onChange={handleUnitPriceChange}
          onBlur={handleUnitPriceBlur}
          placeholder={quickAddT("placeholderUnitPrice")}
        />
        {unitPriceError && <p className="text-xs text-destructive">{unitPriceError}</p>}
      </div>

      {/* ── Summary / cost preview ── */}
      {previewParsed && (
        <div className="rounded-md bg-muted/50 px-3 py-2 space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">{formatOptionShort(previewParsed)}</span>
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
              {t("optionBadge")}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">{formatOptionLabel(previewParsed)}</p>
          <p className="text-[11px] font-mono text-muted-foreground">{previewOcc}</p>
          {previewCost !== null && (
            <p className="text-xs text-muted-foreground">
              {t("estCost", {
                cost: previewCost.toFixed(2),
                qty: qtyNum,
                ask: ask?.toFixed(2) ?? "",
              })}
            </p>
          )}
        </div>
      )}

      {/* ── Paste OCC ── */}
      <div className="pt-1 border-t">
        <button
          type="button"
          className="text-xs text-primary underline underline-offset-2 hover:text-primary/80"
          onClick={() => setPasteMode((v) => !v)}
        >
          {t("pasteOcc")}
        </button>

        {pasteMode && (
          <div className="mt-2 space-y-2">
            <Label htmlFor={`${fieldId}-occ`}>{t("occSymbol")}</Label>
            <Input
              id={`${fieldId}-occ`}
              value={pasteValue}
              onChange={(e) => setPasteValue(e.target.value.toUpperCase())}
              placeholder={t("placeholderOcc")}
              autoFocus
            />
            {pasteError && <p className="text-xs text-destructive">{pasteError}</p>}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setPasteMode(false);
                  setPasteValue("");
                  setPasteError(null);
                }}
              >
                {t("cancel")}
              </Button>
              <Button type="button" size="sm" onClick={handlePaste}>
                {t("use")}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ── Actions ── */}
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={!canSubmit}>
          {onConfigure ? t("next") : loading ? t("adding") : t("addOption")}
        </Button>
      </div>
    </form>
  );
}
