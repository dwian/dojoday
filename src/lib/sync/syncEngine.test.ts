import { describe, expect, it } from "vitest";
import { AppService } from "../app/appService";
import { InMemoryEventStore } from "../storage/eventStore";
import { LOG_FILE_FORMAT, logFileName, syncOnce } from "./syncEngine";
import { InMemoryTransport } from "./transport";

/** A simulated device with its own database and adjustable clock. */
class Device {
  store = new InMemoryEventStore();
  app!: AppService;
  now = 1_000;

  static async create(): Promise<Device> {
    const d = new Device();
    d.app = await AppService.open(d.store, () => d.now);
    return d;
  }

  sync(server: InMemoryTransport) {
    return syncOnce(this.app, this.store, server);
  }

  /** Simulates an app restart with the same database. */
  async restart() {
    this.app = await AppService.open(this.store, () => this.now);
  }
}

const titles = (d: Device) =>
  [...d.app.state().quests.values()].map((q) => q.title).sort();

describe("sync between two devices", () => {
  it("transfers quests in both directions", async () => {
    const server = new InMemoryTransport();
    const a = await Device.create();
    const b = await Device.create();
    await a.app.create({ title: "From A", difficulty: "easy" });
    await b.app.create({ title: "From B", difficulty: "hard" });

    await a.sync(server);
    await b.sync(server);
    await a.sync(server);

    expect(titles(a)).toEqual(["From A", "From B"]);
    expect(a.app.state()).toEqual(b.app.state());
  });

  it("merges offline changes to the same field: the later one applies", async () => {
    const server = new InMemoryTransport();
    const a = await Device.create();
    const b = await Device.create();
    const id = await a.app.create({ title: "Original", difficulty: "normal" });
    await a.sync(server);
    await b.sync(server);

    // Both offline
    a.now = 2_000;
    await a.app.update(id, { title: "Earlier (A)" });
    b.now = 3_000;
    await b.app.update(id, { title: "Later (B)" });

    await a.sync(server);
    await b.sync(server);
    await a.sync(server);

    expect(a.app.state().quests.get(id)?.title).toBe("Later (B)");
    expect(a.app.state()).toEqual(b.app.state());
  });

  it("grants XP only once if both devices check off offline", async () => {
    const server = new InMemoryTransport();
    const a = await Device.create();
    const b = await Device.create();
    const id = await a.app.create({ title: "Q", difficulty: "hard" });
    await a.sync(server);
    await b.sync(server);

    await a.app.complete(id);
    await b.app.complete(id);
    await a.sync(server);
    await b.sync(server);
    await a.sync(server);

    expect(a.app.state().totalXp).toBe(100);
    expect(b.app.state().totalXp).toBe(100);
  });

  it("transfers nothing again on repeated sync", async () => {
    const server = new InMemoryTransport();
    const a = await Device.create();
    const b = await Device.create();
    await a.app.create({ title: "Q", difficulty: "easy" });
    await a.sync(server);
    await b.sync(server);

    const again = await a.sync(server);
    expect(again.eventsSent).toBe(0);
    expect(again.filesDownloaded).toBe(0);
    expect((await b.sync(server)).eventsReceived).toBe(0);
    expect(server.files.size).toBe(1);
  });

  it("uploads nothing twice after a restart", async () => {
    const server = new InMemoryTransport();
    const a = await Device.create();
    await a.app.create({ title: "Q", difficulty: "easy" });
    await a.sync(server);
    await a.restart();
    expect((await a.sync(server)).eventsSent).toBe(0);
  });

  it("loses nothing if the sync aborts after uploading", async () => {
    const server = new InMemoryTransport();
    const a = await Device.create();
    const b = await Device.create();
    await a.app.create({ title: "Q", difficulty: "easy" });

    // Interrupted after uploading, before the state is saved
    const metaSet = a.store.metaSet.bind(a.store);
    a.store.metaSet = async () => {
      throw new Error("Abort");
    };
    await expect(a.sync(server)).rejects.toThrow("Abort");
    a.store.metaSet = metaSet;

    // The next sync uploads the same events again; B takes them over once.
    expect((await a.sync(server)).eventsSent).toBe(1);
    expect(server.files.size).toBe(2);
    await b.sync(server);
    expect(titles(b)).toEqual(["Q"]);
    expect(b.app.state().quests.size).toBe(1);
  });

  it("uploads everything to a new server after resetting the sync state", async () => {
    const alt = new InMemoryTransport();
    const a = await Device.create();
    await a.app.create({ title: "Q1", difficulty: "easy" });
    await a.sync(alt);

    const neu = new InMemoryTransport();
    expect((await a.sync(neu)).eventsSent).toBe(0); // without reset: nothing
    await a.store.clearSyncState();
    expect((await a.sync(neu)).eventsSent).toBe(1);

    const b = await Device.create();
    await b.sync(neu);
    expect(titles(b)).toEqual(["Q1"]);
  });

  it("keeps concurrent changes of different fields on two devices", async () => {
    const server = new InMemoryTransport();
    const a = await Device.create();
    const b = await Device.create();
    const id = await a.app.create({ title: "Original", difficulty: "normal", attribute: "mind" });
    await a.sync(server);
    await b.sync(server);

    // Both offline; the edit form sends all fields, only changes are stored.
    a.now = 2_000;
    await a.app.update(id, { title: "New title (A)", difficulty: "normal", attribute: "mind" });
    b.now = 3_000;
    await b.app.update(id, { title: "Original", difficulty: "hard", attribute: "mind" });

    await a.sync(server);
    await b.sync(server);
    await a.sync(server);

    const q = a.app.state().quests.get(id)!;
    expect(q.title).toBe("New title (A)");
    expect(q.difficulty).toBe("hard");
    expect(a.app.state()).toEqual(b.app.state());
  });

  it("keeps concurrent change of due date and title on two devices", async () => {
    const server = new InMemoryTransport();
    const a = await Device.create();
    const b = await Device.create();
    const id = await a.app.create({ title: "Q", difficulty: "normal", due: "2027-01-10" });
    await a.sync(server);
    await b.sync(server);
    a.now = 2_000;
    await a.app.update(id, { due: "2027-01-12" });
    b.now = 3_000;
    await b.app.update(id, { title: "Q new" });
    await a.sync(server);
    await b.sync(server);
    await a.sync(server);
    const q = a.app.state().quests.get(id)!;
    expect(q.due).toBe("2027-01-12");
    expect(q.title).toBe("Q new");
    expect(a.app.state()).toEqual(b.app.state());
  });

  it("creates the next occurrence only once, even if both devices create it", async () => {
    const server = new InMemoryTransport();
    const a = await Device.create();
    const b = await Device.create();
    const tplId = (await a.app.createRecurring({
      title: "Laundry", difficulty: "easy", attribute: "craft",
      every: 1, unit: "week", anchor: "calendar", start: "1970-01-08",
    }))!;
    await a.sync(server);
    await b.sync(server);
    // Both complete the same occurrence offline and each creates the next one.
    await a.app.complete(`${tplId}:1`);
    await b.app.complete(`${tplId}:1`);
    await a.sync(server);
    await b.sync(server);
    await a.sync(server);
    const openOf = (d: Device) =>
      [...d.app.state().quests.values()].filter((q) => q.template === tplId && !q.completedAt);
    expect(openOf(a)).toHaveLength(1);
    expect(openOf(b)).toHaveLength(1);
    expect(a.app.state().totalXp).toBe(25);
    expect(a.app.state()).toEqual(b.app.state());
  });

  it("syncs the salutation between the devices", async () => {
    const server = new InMemoryTransport();
    const a = await Device.create();
    const b = await Device.create();
    await a.app.setSalutation("w");
    await a.sync(server);
    await b.sync(server);
    expect(b.app.state().profile.salutation).toBe("w");
  });
});

describe("checking received files", () => {
  it("reports a required update for a newer file format and retries later", async () => {
    const server = new InMemoryTransport();
    const a = await Device.create();
    const name = logFileName("other-device");
    await server.upload(name, JSON.stringify({ format: LOG_FILE_FORMAT + 1, device: "other-device", events: [] }));

    const r = await a.sync(server);
    expect(r.filesNewer).toBe(1);
    expect(a.app.updateRequired).toBe(true);
    expect((await a.store.syncedFiles()).has(name)).toBe(false);
  });

  it("ignores events attributed to a device other than the file owner", async () => {
    const server = new InMemoryTransport();
    const a = await Device.create();
    const b = await Device.create();
    await b.app.create({ title: "Real", difficulty: "easy" });
    await b.sync(server);

    // A file under a foreign name with events of B
    const [bFile] = [...server.files.entries()];
    await server.upload(logFileName("forger"), bFile[1]);

    const r = await a.sync(server);
    expect(r.filesInvalid).toBe(1);
    expect(titles(a)).toEqual(["Real"]);
  });

  it("skips unreadable files and retries them later", async () => {
    const server = new InMemoryTransport();
    const a = await Device.create();
    const name = logFileName("other-device");
    await server.upload(name, "no json");
    expect((await a.sync(server)).filesInvalid).toBe(1);
    expect((await a.store.syncedFiles()).has(name)).toBe(false);
  });

  it("stores events of newer versions and reports a required update", async () => {
    const server = new InMemoryTransport();
    const a = await Device.create();
    const b = await Device.create();
    await b.app.create({ title: "Q", difficulty: "easy" });
    await b.sync(server);
    const [[, content]] = [...server.files.entries()];
    const file = JSON.parse(content);
    file.events[0] = { ...file.events[0], id: "new", v: 99, type: "campaign.created" };
    server.files.clear();
    await server.upload(logFileName(b.app.deviceId), JSON.stringify(file));

    await a.sync(server);
    expect(a.app.updateRequired).toBe(true);
    expect(a.app.state().quests.size).toBe(0);
  });
});
