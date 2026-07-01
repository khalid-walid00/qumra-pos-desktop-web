export const fmtSAR = (n: number) => {
  const v = Math.round(n * 100) / 100;
  return v.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

export const fmtInt = (n: number) => Number(n).toLocaleString("en-US");

const padz = (n: number) => String(n).padStart(2, "0");

export const fmtClock = (d: Date) => `${padz(d.getHours())}:${padz(d.getMinutes())}`;

const AR_MONTHS = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

export const fmtDateAr = (d: Date) =>
  `${d.getDate()} ${AR_MONTHS[d.getMonth()]} ${d.getFullYear()}`;

export const fmtDateEn = (d: Date) =>
  d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function pickDateFmt(lang: string) {
  return lang.startsWith("ar") ? fmtDateAr : fmtDateEn;
}

function pickClockFmt(_lang: string) {
  return fmtClock;
}

export const fmtDateTime = (iso: string | null | undefined, lang: string) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  const df = pickDateFmt(lang);
  const cf = pickClockFmt(lang);
  return `${df(d)} ${cf(d)}`;
};

export const fmtDate = (iso: string | null | undefined, lang: string) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return pickDateFmt(lang)(d);
};

export const fmtTime = (iso: string | null | undefined, _lang?: string) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return fmtClock(d);
};

export const fmtDuration = (
  fromIso: string | null | undefined,
  toIso: string | null | undefined,
  lang?: string,
) => {
  if (!fromIso) return "—";
  const end = toIso ? new Date(toIso).getTime() : Date.now();
  const ms = end - new Date(fromIso).getTime();
  if (ms < 0) return "—";
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  const isAr = lang?.startsWith("ar");
  if (h === 0) return isAr ? `${m}د` : `${m}m`;
  return isAr ? `${h}س ${m}د` : `${h}h ${m}m`;
};
