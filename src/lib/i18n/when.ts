import type { Quest } from "../domain/quests";
import { formatDateTime, isOverdue, parseDateTime, relativeDay } from "../domain/schedule";
import { formatDay } from "./list";
import type { Translate } from "./translator";

/** "heute", "morgen" or the date, with time if set; relative to ritual day `today`. */
export function whenText(value: string, today: string, t: Translate): string {
  const p = parseDateTime(value);
  if (!p) return "";
  const rel = relativeDay(p.day, today);
  const day = rel === "today" ? t("day.today") : rel === "tomorrow" ? t("day.tomorrow") : formatDay(p.day, t.locale);
  return p.time ? `${day} ${p.time}` : day;
}

/** Part of the date info below a quest */
export interface DatePart {
  text: string;
  overdue: boolean;
}

/**
 * Due date and scheduled date of a quest as texts for the info line. The scheduled date appears
 * while it lies ahead, and all day if it has a time.
 */
export function dateParts(q: Pick<Quest, "due" | "scheduled">, today: string, t: Translate, now = new Date()): DatePart[] {
  const parts: DatePart[] = [];
  if (q.due) {
    parts.push({ text: t("quest.due", { when: whenText(q.due, today, t) }), overdue: isOverdue(q.due, now, today) });
  }
  const s = parseDateTime(q.scheduled);
  if (s && (s.day > today || (s.day === today && s.time !== null))) {
    parts.push({ text: t("quest.scheduled", { when: whenText(formatDateTime(s.day, s.time), today, t) }), overdue: false });
  }
  return parts;
}
