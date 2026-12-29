/**
 * State shared by all pages: one AppService, one database, one sync, calendar and backup
 * controller.
 * Opened by `init()` from +layout.svelte and kept for the lifetime of the app.
 */

import { AppService, DomainError, type AppState } from "./appService";
import type { EventStore } from "../storage/eventStore";
import { SyncController } from "./syncController.svelte";
import { CalendarController } from "./calendarController.svelte";
import { BackupController } from "./backupController.svelte";
import { SqliteEventStore } from "../storage/sqliteEventStore";
import type { MessageKey } from "../i18n/de";
import { loadLanguage, messagesFor, resolveLocale, saveLanguage, type LanguageChoice, type Locale } from "../i18n/locale";
import { createTranslator, type Translate } from "../i18n/translator";
import * as setup from "../sync/setup";
import { takeLegacyOverdue } from "./preferences";

/** User action on the service, see `Session.act` */
export type UserAction = (s: AppService) => Promise<unknown>;

class Session {
  service = $state.raw<AppService | null>(null);
  sync = $state.raw<SyncController | null>(null);
  calendar = $state.raw<CalendarController | null>(null);
  backup = $state.raw<BackupController | null>(null);
  // $state.raw: the state is replaced as a whole on every change, never mutated.
  view = $state.raw<AppState | null>(null);
  loadError = $state("");
  /** Main page or "Today", whichever was shown last; back links and new entries return there. */
  home = $state<"/" | "/today">("/");

  /**
   * Recovery key after creating a sync, until the user confirms having noted it. Rust keeps a
   * copy in memory so it survives a reload of the UI. Never stored.
   */
  pendingRecoveryKey = $state<string | null>(null);

  private store: EventStore | null = null;

  /** UI language chosen on this device ("system": the language of the operating system) */
  language = $state<LanguageChoice>(loadLanguage());
  locale: Locale = $derived(resolveLocale(this.language, typeof navigator === "undefined" ? [] : navigator.languages));

  /** Translator with the current language and salutation. */
  t: Translate = $derived(createTranslator(this.locale, messagesFor(this.locale), this.view?.profile.salutation ?? null));

  setLanguage(choice: LanguageChoice) {
    this.language = choice;
    saveLanguage(choice);
  }

  /** Current ritual day; recomputed whenever the view is refreshed. */
  today: string = $derived.by(() => {
    void this.view;
    return this.service?.today() ?? "";
  });

  /** Rewards locked after missed supervisions; recomputed whenever the view is refreshed. */
  rewardsLocked: boolean = $derived.by(() => {
    void this.view;
    return this.service?.rewardsLocked() ?? false;
  });

  private opening: Promise<void> | null = null;

  init(): Promise<void> {
    this.opening ??= this.open();
    return this.opening;
  }

  private async open() {
    try {
      const store = await SqliteEventStore.open();
      this.store = store;
      const service = await AppService.open(store);
      // Create missing occurrences (e.g. after a longer break or on a new day).
      await service.ensureRecurring();
      // Supervision settings used to be stored per device; they are synced now.
      const legacy = takeLegacyOverdue();
      if (legacy && service.state().profile.overdue.mode === "show") await service.setOverdue(legacy);
      this.service = service;
      this.view = service.state();
      this.sync = new SyncController(service, store, () => this.refresh());
      await this.sync.refreshStatus();
      const sync = this.sync;
      this.calendar = new CalendarController(
        service,
        store,
        () => sync.run(),
        () => {
          this.refresh();
          sync.schedule();
        },
      );
      await this.calendar.refreshStatus();
      // Calendar sync on open, after the first WebDAV sync (runs in the background)
      void this.calendar.run();
      this.backup = new BackupController(service, store, () => {
        this.refresh();
        sync.schedule();
      });
      await this.backup.refreshStatus();
      // Automatic backup on open if due (runs in the background)
      void this.backup.runIfDue();
      this.pendingRecoveryKey = await setup.pendingRecoveryKey();
    } catch (e) {
      this.loadError = String(e);
    }
  }

  /** The user has noted the key: forget it everywhere. */
  async confirmRecoveryKey(): Promise<void> {
    await setup.confirmRecoveryKey();
    this.pendingRecoveryKey = null;
  }

  /** After setting up or deleting a sync: forget the sync state and reload the status. */
  async resetSync(): Promise<void> {
    await this.store?.clearSyncState();
    await this.sync?.refreshStatus();
  }

  refresh() {
    if (this.service) this.view = this.service.state();
  }

  /**
   * Runs a user action, refreshes the view and schedules a sync. Returns an error message or an
   * empty string; pages show it below their content.
   */
  async act(action: UserAction): Promise<string> {
    const service = this.service;
    if (!service) return "";
    try {
      await action(service);
      return "";
    } catch (e) {
      if (e instanceof DomainError) return this.t(`error.${e.code}` as MessageKey);
      return this.t("error.action", { message: String(e) });
    } finally {
      this.refresh();
      this.sync?.schedule();
    }
  }
}

export const session = new Session();
