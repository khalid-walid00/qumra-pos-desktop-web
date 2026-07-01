/** Strip keys whose value is null/undefined/empty string from an object. */
export function cleanObject<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v == null) continue;
    if (typeof v === "string" && v.length === 0) continue;
    out[k] = v;
  }
  return out as Partial<T>;
}
