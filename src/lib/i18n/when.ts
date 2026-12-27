import type { Quest } from "../domain/quests";
import { isOverdue, isScheduledLater, parseDateTime, relativeDay } from "../domain/schedule";
import { formatDay } from "./list";
import type { Translate } from "./translator";

/** "heute", "morgen" or the date, with time if set; relative to ritual day `today`. */
export function whenText(value: string, today: string, t: Translate): string {
  const p = parseDateTime(value);
  if (!p) return "";
  const rel = relativeDay(p.day, today);
  const day = rel === "today" ? t("day.today") : rel === "tomorrow" ? t("day.tomorrow") : formatDay(p.day, "de");
  return p.time ? `${day} ${p.time}` : day;
}

/** Part of the date info below a quest or JDI */
export interface DatePart {
  text: string;
  overdue: boolean;
}

/** Due date and, while still ahead, scheduled date of a quest as texts for the info line. */
export function dateParts(q: Pick<Quest, "due" | "scheduled">, today: string, t: Translate, now = new Date()): DatePart[] {
  const parts: DatePart[] = [];
  if (q.due) {
    parts.push({ text: t("quest.due", { when: whenText(q.due, today, t) }), overdue: isOverdue(q.due, now, today) });
  }
  if (q.scheduled && isScheduledLater(q.scheduled, today)) {
    parts.push({ text: t("quest.scheduled", { when: whenText(q.scheduled, today, t) }), overdue: false });
  }
  return parts;
}
