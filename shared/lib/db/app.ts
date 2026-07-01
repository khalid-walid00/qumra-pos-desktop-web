import { db } from "./qumra.db";
import { findCurrentApp } from "@qumra/shared/lib/apis/app.api";
import i18n from "@qumra/shared/i18n/config";

const APP_DATA_KEY = "app_data";

const CURRENCY_SYMBOLS: Record<string, string> = {
  TND: "د.ت",
  MAD: "د.م.",
  AED: "د.إ",
  USD: "$",
  YER: "ريال",
  JOD: "د.أ",
  OMR: "ر.ع",
  EGP: "ج.م",
  IQD: "د.ع",
  SAR: "ر.س",
};

function lookupSymbol(code: string): string | undefined {
  return CURRENCY_SYMBOLS[code.toUpperCase()];
}

interface AppCache {
  name?: string;
  logoUrl?: string;
  currencySymbol: string;
  currencyCode: string;
  defaultCountryId: string | null;
}

let cached: AppCache | null = null;

const FALLBACK: AppCache = {
  currencySymbol: "ر.س",
  currencyCode: "SAR",
  defaultCountryId: null,
};

export async function hydrateAppData(): Promise<void> {
  try {
    const row = await db.meta.get(APP_DATA_KEY);
    if (row?.value) {
      cached = JSON.parse(row.value) as AppCache;
      updateI18nCurrency(cached.currencySymbol, cached.currencyCode);
    } else {
      cached = null;
    }
  } catch {
    cached = null;
  }
}

function updateI18nCurrency(symbol: string, code: string): void {
  i18n.addResourceBundle("ar", "translation", { common: { currency: symbol } }, true, true);
  i18n.addResourceBundle("en", "translation", { common: { currency: code } }, true, true);
  i18n.addResourceBundle("ar", "translation", { receipt: { currency: symbol } }, true, true);
  i18n.addResourceBundle("en", "translation", { receipt: { currency: code } }, true, true);
  i18n.emit("languageChanged", i18n.language || "ar");
}

export function getAppName(): string | undefined {
  return cached?.name;
}

export function getAppLogoUrl(): string | undefined {
  return cached?.logoUrl;
}

export function getCurrencySymbol(): string {
  return cached?.currencySymbol ?? FALLBACK.currencySymbol;
}

export function getCurrencyCode(): string {
  return cached?.currencyCode ?? FALLBACK.currencyCode;
}

export function getDefaultCountryId(): string | null {
  return cached?.defaultCountryId ?? null;
}

export async function fetchAndCacheAppData(signal?: AbortSignal): Promise<void> {
  const app = await findCurrentApp(signal);
  if (!app) return;

  const currency = app.generalSettings?.currency;
  const country = app.generalSettings?.country;

  const code = currency?.currencyCode ?? FALLBACK.currencyCode;
  const appCache: AppCache = {
    name: app.name,
    logoUrl: app.logo?.fileUrl,
    currencySymbol:
      lookupSymbol(code) ?? currency?.currencySymbol ?? FALLBACK.currencySymbol,
    currencyCode: code,
    defaultCountryId: country?._id ?? null,
  };

  await db.meta.put({ key: APP_DATA_KEY, value: JSON.stringify(appCache) });
  cached = appCache;
  updateI18nCurrency(appCache.currencySymbol, appCache.currencyCode);
}
