<script lang="ts">
  // Calendar (CalDAV) section of the settings page: set up, sync, disconnect.
  // Credentials go straight to Rust, which keeps them in the system keystore.
  import { session } from "../app/session.svelte";
  import { toSyncError } from "../app/syncController.svelte";
  import { discoverCalendars, type CalendarInfo } from "../calendar/transport";
  import { calendarErrorText } from "../calendar/errorText";
  import { requestLocalNetwork } from "../sync/setup";

  const t = $derived(session.t);
  const cal = $derived(session.calendar);

  let url = $state("");
  let user = $state("");
  let password = $state("");
  let calendars = $state<CalendarInfo[]>([]);
  let chosen = $state("");
  let busy = $state(false);
  let error = $state("");
  let confirmDisconnect = $state(false);

  async function search(event: Event) {
    event.preventDefault();
    error = "";
    if (!url.trim() || !user.trim() || !password) {
      error = t("calendar.validation.missing");
      return;
    }
    busy = true;
    await requestLocalNetwork();
    try {
      calendars = await discoverCalendars(url.trim(), user.trim(), password);
      chosen = calendars[0]?.href ?? "";
    } catch (e) {
      error = calendarErrorText(toSyncError(e), t);
    } finally {
      busy = false;
    }
  }

  async function connect() {
    const c = calendars.find((x) => x.href === chosen);
    if (!c || !cal) return;
    busy = true;
    error = "";
    try {
      await cal.setup(c.href, c.name, user.trim(), password);
      password = "";
      calendars = [];
    } catch (e) {
      error = calendarErrorText(toSyncError(e), t);
    } finally {
      busy = false;
    }
  }

  async function disconnect() {
    confirmDisconnect = false;
    try {
      await cal?.disconnect();
    } catch (e) {
      error = calendarErrorText(toSyncError(e), t);
    }
  }

  const timeFormat = $derived(new Intl.DateTimeFormat(session.locale, { hour: "2-digit", minute: "2-digit" }));
</script>

{#if cal?.configured}
  <p>{t("calendar.connectedTo", { name: cal.name ?? "" })}</p>
  {#if cal.error}
    <p class="error" role="alert">{calendarErrorText(cal.error, t)}</p>
  {:else if cal.lastSync && cal.lastResult}
    <p class="hint">
      {t("calendar.lastSync", {
        time: timeFormat.format(cal.lastSync),
        written: cal.lastResult.written,
        imported: cal.lastResult.imported,
      })}
    </p>
  {/if}
  <div class="row">
    <button disabled={cal.running} onclick={() => cal?.run()}>{cal.running ? t("sync.working") : t("calendar.syncNow")}</button>
    {#if !confirmDisconnect}
      <button class="secondary" onclick={() => (confirmDisconnect = true)}>{t("calendar.disconnect")}</button>
    {/if}
  </div>
  {#if confirmDisconnect}
    <div class="card">
      <p>{t("calendar.disconnectConfirm")}</p>
      <div class="row">
        <button onclick={disconnect}>{t("calendar.disconnectYes")}</button>
        <button class="secondary" onclick={() => (confirmDisconnect = false)}>{t("sync.cancel")}</button>
      </div>
    </div>
  {/if}
{:else}
  <p class="hint">{t("calendar.intro")}</p>
  <p class="hint">{t("calendar.plaintext")}</p>
  {#if calendars.length === 0}
    <form onsubmit={search} autocomplete="off">
      <label class="field">
        {t("calendar.field.url")}
        <input type="url" inputmode="url" autocapitalize="none" spellcheck="false" bind:value={url} />
        <span class="hint">{t("calendar.field.urlHint")}</span>
      </label>
      <label class="field">
        {t("sync.field.user")}
        <input autocapitalize="none" spellcheck="false" bind:value={user} />
      </label>
      <label class="field">
        {t("calendar.field.password")}
        <input type="password" bind:value={password} />
      </label>
      <div class="row">
        <button type="submit" disabled={busy}>{busy ? t("sync.working") : t("calendar.search")}</button>
      </div>
    </form>
  {:else}
    <fieldset class="calendars">
      <legend>{t("calendar.choose")}</legend>
      {#each calendars as c (c.href)}
        <label class="choice"><input type="radio" bind:group={chosen} value={c.href} /> {c.name}</label>
      {/each}
    </fieldset>
    <div class="row">
      <button disabled={busy || !chosen} onclick={connect}>{busy ? t("sync.working") : t("calendar.connect")}</button>
      <button class="secondary" onclick={() => (calendars = [])}>{t("sync.cancel")}</button>
    </div>
  {/if}
{/if}

{#if error}
  <p class="error" role="alert">{error}</p>
{/if}

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin-bottom: 1rem;
  }

  .calendars {
    border: none;
    padding: 0;
    margin: 0 0 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .choice {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }

  legend {
    padding: 0;
    margin-bottom: 0.4rem;
  }
</style>
