import type { RecurrenceAnchor, RecurrenceUnit } from "../domain/events";
import type { MessageKey } from "./de";
import type { Translate } from "./translator";

/** "monatlich", "alle 3 Monate", … */
export function rhythmText(every: number, unit: RecurrenceUnit, t: Translate): string {
  return t(`recurring.rhythm.${unit}` as MessageKey, { n: every });
}

export function anchorText(anchor: RecurrenceAnchor, t: Translate): string {
  return t(`recurring.anchor.${anchor}` as MessageKey);
}
