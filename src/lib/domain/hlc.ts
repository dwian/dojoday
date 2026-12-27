/**
 * Hybrid Logical Clock (HLC), used to order events across devices. A timestamp consists of
 * - `wall`: milliseconds, the largest wall time seen so far (never goes backwards),
 * - `counter`: events within the same millisecond,
 * - `node`: device ID, breaks ties.
 * A device with a wrong clock therefore cannot place its changes before newer ones it has
 * already seen. Algorithm by Kulkarni et al., "Logical Physical Clocks and Consistent
 * Snapshots in Globally Distributed Databases" (2014).
 */

export interface Hlc {
  readonly wall: number;
  readonly counter: number;
  readonly node: string;
}

const WALL_DIGITS = 15; // enough until year ~33658
const COUNTER_DIGITS = 6;
const MAX_COUNTER = 10 ** COUNTER_DIGITS - 1;

class HlcError extends Error {}

export function initialHlc(node: string): Hlc {
  if (!node || node.includes("|")) throw new HlcError("Invalid device ID");
  return { wall: 0, counter: 0, node };
}

/** Timestamp for a new local event; `now` is the device time in milliseconds. */
export function tick(local: Hlc, now: number): Hlc {
  if (now > local.wall) return { wall: now, counter: 0, node: local.node };
  return bump(local.wall, local.counter, local.node);
}

/** Advances the clock after receiving a remote event, so later local events sort after it. */
export function receive(local: Hlc, remote: Hlc, now: number): Hlc {
  const wall = Math.max(local.wall, remote.wall, now);
  if (wall === local.wall && wall === remote.wall) {
    return bump(wall, Math.max(local.counter, remote.counter), local.node);
  }
  if (wall === local.wall) return bump(wall, local.counter, local.node);
  if (wall === remote.wall) return bump(wall, remote.counter, local.node);
  return { wall, counter: 0, node: local.node };
}

function bump(wall: number, counter: number, node: string): Hlc {
  if (counter >= MAX_COUNTER) throw new HlcError("HLC counter overflow");
  return { wall, counter: counter + 1, node };
}

/** Negative if `a` is before `b`, positive if after, 0 if equal. */
export function compareHlc(a: Hlc, b: Hlc): number {
  if (a.wall !== b.wall) return a.wall - b.wall;
  if (a.counter !== b.counter) return a.counter - b.counter;
  return a.node < b.node ? -1 : a.node > b.node ? 1 : 0;
}

/**
 * Text form that sorts lexicographically like `compareHlc`; stored in events and the database.
 * Example: `001766687000000|000003|<device-id>`
 */
export function formatHlc(h: Hlc): string {
  return [
    String(h.wall).padStart(WALL_DIGITS, "0"),
    String(h.counter).padStart(COUNTER_DIGITS, "0"),
    h.node,
  ].join("|");
}

export function parseHlc(s: string): Hlc {
  const parts = s.split("|");
  if (parts.length !== 3) throw new HlcError(`Invalid HLC value: ${s}`);
  const [wallStr, counterStr, node] = parts;
  if (wallStr.length !== WALL_DIGITS || counterStr.length !== COUNTER_DIGITS || !node) {
    throw new HlcError(`Invalid HLC value: ${s}`);
  }
  const wall = Number(wallStr);
  const counter = Number(counterStr);
  if (!Number.isSafeInteger(wall) || !Number.isSafeInteger(counter)) {
    throw new HlcError(`Invalid HLC value: ${s}`);
  }
  return { wall, counter, node };
}
