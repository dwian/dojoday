/** Joins terms according to the locale, e.g. "Charisma, Craft and Knowledge" in English. */
export function joinList(items: string[], locale: string): string {
  return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(items);
}

/** Short ritual day for the locale, e.g. "11.1." in German. */
export function formatDay(day: string, locale: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale, { day: "numeric", month: "numeric" });
}

/** Long ritual day for the locale, e.g. "Sonntag, 10. Januar" in German. */
export function formatLongDay(day: string, locale: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
}

/** Weekday and time of a moment, e.g. "Sa., 10:00" in German. */
export function formatWeekdayTime(date: Date, locale: string): string {
  return date.toLocaleString(locale, { weekday: "short", hour: "2-digit", minute: "2-digit" });
}
