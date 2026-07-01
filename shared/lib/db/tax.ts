import { db } from "./qumra.db";
import { getTax } from "@qumra/shared/lib/apis/tax.api";

const TAX_CONFIG_KEY = "tax_config";
const FALLBACK_RATE = 0.15;

let cachedRate: number | null = null;

export async function hydrateTaxRate(): Promise<void> {
  try {
    const row = await db.meta.get(TAX_CONFIG_KEY);
    if (row?.value) {
      const config = JSON.parse(row.value) as { rate: number };
      cachedRate = config.rate ?? FALLBACK_RATE;
    } else {
      cachedRate = FALLBACK_RATE;
    }
  } catch {
    cachedRate = FALLBACK_RATE;
  }
}

export function getTaxRate(): number {
  return cachedRate ?? FALLBACK_RATE;
}

export async function fetchAndCacheTax(signal?: AbortSignal): Promise<void> {
  const tax = await getTax(signal);
  if (!tax) return;
  const rate = tax.amountType === "percentage" ? tax.amount / 100 : tax.amount;
  await db.meta.put({
    key: TAX_CONFIG_KEY,
    value: JSON.stringify({ rate, updatedAt: new Date().toISOString() }),
  });
  cachedRate = rate;
}
