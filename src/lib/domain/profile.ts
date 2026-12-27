/** Profile state derived from events; every field follows "later change wins" (by HLC). */

import { orderEvents, PROFILE_ENTITY, type AnyEvent, type Salutation } from "./events";

export interface Profile {
  /** null until the start page has asked for it */
  readonly salutation: Salutation | null;
  /** ID of the skygate campaign */
  readonly skygate: string | null;
}

export function projectProfile(events: Iterable<AnyEvent>): Profile {
  let salutation: Salutation | null = null;
  let skygate: string | null = null;
  for (const e of orderEvents(events)) {
    if (e.type !== "profile.updated" || e.entity !== PROFILE_ENTITY) continue;
    if (e.data.salutation !== undefined) salutation = e.data.salutation;
    if (e.data.skygate !== undefined) skygate = typeof e.data.skygate === "string" && e.data.skygate ? e.data.skygate : null;
  }
  return { salutation, skygate };
}
