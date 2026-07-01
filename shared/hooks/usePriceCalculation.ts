import { useMemo, useEffect, useState, useRef, startTransition } from "react";
import { buildCalculatePriceInput, calculateOrderPrice } from "@qumra/shared/lib/apis/order.api";
import { computeTotals } from "@qumra/shared/lib/stores/cart";
import { ENABLE_OFFLINE_VAT } from "@qumra/shared/lib/constants/cart.constant";
import { useNetworkStatus } from "@qumra/shared/hooks/useNetworkStatus";
import { API_TIMEOUT } from "@qumra/shared/lib/constants/api.constant";
import type { CartLine, Discount, Totals } from "@qumra/shared/lib/types";

export const EMPTY_TOTALS: Totals = {
  subtotal: 0,
  discountAmt: 0,
  vat: 0,
  total: 0,
  itemCount: 0,
  offers: null,
};

interface PriceCalcInput {
  lines: CartLine[];
  discount: Discount;
  customTax?: Discount | null;
  customerId?: string | null;
}

export function usePriceCalculation({ lines, discount, customTax }: PriceCalcInput) {
  const isOnline = useNetworkStatus();
  const [apiTotals, setApiTotals] = useState<Totals | null>(null);
  const [isApiLoading, setIsApiLoading] = useState(false);
  const fetchKey = useRef(0);

  const localTotals = useMemo(
    () =>
      computeTotals(lines, discount, isOnline || ENABLE_OFFLINE_VAT, customTax ?? null),
    [lines, discount, isOnline, customTax],
  );

  useEffect(() => {
    if (!isOnline || lines.length === 0 || customTax) return;

    fetchKey.current += 1;
    const key = fetchKey.current;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT);

    startTransition(() => setIsApiLoading(true));

    const input = buildCalculatePriceInput({ lines, discount, customTax });
    calculateOrderPrice(input, controller.signal)
      .then((res) => {
        if (key !== fetchKey.current) return;
        if (res.success && res.data) {
          const d = res.data;
          setApiTotals({
            subtotal: d.totalPrice ?? 0,
            discountAmt: d.discountAmount ?? 0,
            vat: d.taxAmount ?? 0,
            total: d.totalPriceWithTax ?? 0,
            itemCount: lines.reduce((s, l) => s + l.qty, 0),
            offers: d.offers ?? null,
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        clearTimeout(timeoutId);
        setIsApiLoading(false);
      });

    return () => {
      controller.abort();
      clearTimeout(timeoutId);
    };
  }, [isOnline, lines, discount, customTax]);

  const displayTotals =
    !isOnline || lines.length === 0 || customTax
      ? localTotals
      : (apiTotals ?? localTotals);
  const isFetching = isOnline && lines.length > 0 && !customTax && isApiLoading;

  return { data: displayTotals, isFetching };
}
