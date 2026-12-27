// Repeated restores ("time travel") checked against a model: after each step, the state must
// equal the projection of exactly the events the user has lived through on the current timeline.
import { describe, expect, it } from "vitest";
import { AppService } from "./appService";
import { InMemoryEventStore } from "../storage/eventStore";
import { projectGame } from "../domain/game";
import { projectProfile } from "../domain/profile";
import type { AnyEvent } from "../domain/events";

const HOUR = 3_600_000;
const START = new Date(2027, 0, 10, 12).getTime();

/** Deterministic PRNG (mulberry32) so a failing seed can be replayed. */
function prng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const newest = (events: AnyEvent[]) => events.reduce((max, e) => (e.hlc > max ? e.hlc : max), "");

const normalize = (v: unknown) =>
  JSON.parse(
    JSON.stringify(v, (_k, x) =>
      x instanceof Map ? [...x.entries()].sort(([a], [b]) => (a < b ? -1 : 1)) : x instanceof Set ? [...x].sort() : x,
    ),
  );

async function run(seed: number, steps: number) {
  const rnd = prng(seed);
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)];
  let now = START;
  const store = new InMemoryEventStore();
  const s = await AppService.open(store, () => now);

  // The model: events of the current timeline, and a snapshot of it for every point to travel to.
  let timeline: AnyEvent[] = [];
  const known = new Set<string>();
  const points: { until: string; timeline: AnyEvent[] }[] = [];
  let restores = 0;

  const collect = async () => {
    for (const e of await store.all()) {
      if (known.has(e.hlc)) continue;
      known.add(e.hlc);
      if (e.type !== "game.restored") timeline.push(e);
    }
  };

  const open = () => [...s.state().quests.values()].filter((q) => !q.completedAt && !q.deleted).map((q) => q.id);
  const rituals = () => [...s.state().rituals.values()].filter((r) => !r.deleted).map((r) => r.id);

  for (let i = 0; i < steps; i++) {
    const r = rnd();
    if (r < 0.15)
      await s.create({
        title: `Q${i}`,
        difficulty: pick(["easy", "normal", "hard"] as const),
      });
    else if (r < 0.3 && open().length) await s.complete(pick(open()));
    else if (r < 0.35 && open().length) await s.delete(pick(open()));
    else if (r < 0.4)
      await s.createRitual({
        title: `R${i}`,
        difficulty: "normal",
        frequency: "daily",
      });
    else if (r < 0.5 && rituals().length) await s.performRitual(pick(rituals()));
    else if (r < 0.55) {
      await s.createRecurring({
        title: `S${i}`,
        difficulty: "easy",
        attribute: "craft",
        every: 1,
        unit: "day",
        anchor: pick(["completion", "calendar"] as const),
        start: s.today(),
      });
    } else if (r < 0.57) await s.reset(new Set(open().filter(() => rnd() < 0.5)));
    else if (r < 0.7) {
      now += Math.floor(rnd() * 30) * HOUR;
      await s.ensureRecurring();
    } else if (r < 0.82) {
      await collect();
      points.push({
        until: newest(await store.all()),
        timeline: [...timeline],
      });
    } else if (r < 0.9 && points.length) {
      const b = pick(points);
      now += HOUR;
      await s.travelTo(b.until);
      await collect();
      timeline = [...b.timeline];
      await s.ensureRecurring();
      restores++;
    }
    now += Math.floor(rnd() * 60_000) + 1;
    await collect();

    const state = s.state();
    const expected = {
      ...projectGame(timeline),
      profile: projectProfile(timeline),
    };
    expect(normalize(state), `seed ${seed}, step ${i}`).toEqual(normalize(expected));
  }
  return restores;
}

describe("time travel with repeated restores", () => {
  it("always shows exactly the current timeline", async () => {
    let restores = 0;
    for (let seed = 1; seed <= 150; seed++) restores += await run(seed, 80);
    expect(restores).toBeGreaterThan(500);
  });
});

describe("time travel on two devices", () => {
  it("ends with the same state on both, whatever the order of exchange", async () => {
    for (let seed = 1; seed <= 60; seed++) {
      const rnd = prng(seed);
      let now = START;
      const devices = await Promise.all([0, 1].map(() => AppService.open(new InMemoryEventStore(), () => now)));
      const points: string[] = [];
      const sync = async (from: AppService, to: AppService) => void (await to.ingest(await from.backupEvents()));
      for (let i = 0; i < 80; i++) {
        const s = devices[rnd() < 0.5 ? 0 : 1];
        const open = [...s.state().quests.values()].filter((q) => !q.completedAt && !q.deleted).map((q) => q.id);
        const r = rnd();
        if (r < 0.3) await s.create({ title: `Q${i}`, difficulty: "normal" });
        else if (r < 0.5 && open.length) await s.complete(open[Math.floor(rnd() * open.length)]);
        else if (r < 0.55) {
          await s.createRecurring({
            title: `S${i}`,
            difficulty: "easy",
            attribute: "craft",
            every: 1,
            unit: "day",
            anchor: "completion",
            start: s.today(),
          });
        } else if (r < 0.65) points.push(newest(await s.backupEvents()));
        else if (r < 0.72 && points.length) await s.travelTo(points[Math.floor(rnd() * points.length)]);
        else if (r < 0.85) await sync(devices[0], devices[1]);
        else if (r < 0.95) await sync(devices[1], devices[0]);
        else {
          now += 20 * HOUR;
          await s.ensureRecurring();
        }
        now += 60_000;
      }
      await sync(devices[0], devices[1]);
      await sync(devices[1], devices[0]);
      expect(normalize(devices[0].state()), `seed ${seed}`).toEqual(normalize(devices[1].state()));
    }
  });
});
