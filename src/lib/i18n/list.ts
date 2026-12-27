/** Joins terms according to the locale, e.g. "Charisma, Craft and Knowledge" in English. */
export function joinList(items: string[], locale: string): string {
  return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(items);
}

/** Short ritual day for the locale, e.g. "11.1." in German. */
export function formatDay(day: string, locale: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale, { day: "numeric", month: "numeric" });
}
