import { describe, expect, it } from "vitest";
import { compareHlc, formatHlc, initialHlc, parseHlc, receive, tick } from "./hlc";

const A = "device-a";
const B = "device-b";

describe("tick", () => {
  it("takes the device time when it advances", () => {
    const h = tick(initialHlc(A), 1000);
    expect(h).toEqual({ wall: 1000, counter: 0, node: A });
  });

  it("counts up when the device time stays the same", () => {
    const h1 = tick(initialHlc(A), 1000);
    const h2 = tick(h1, 1000);
    expect(h2).toEqual({ wall: 1000, counter: 1, node: A });
    expect(compareHlc(h1, h2)).toBeLessThan(0);
  });

  it("does not run backwards when the device time jumps back", () => {
    const h1 = tick(initialHlc(A), 5000);
    const h2 = tick(h1, 1000);
    expect(h2.wall).toBe(5000);
    expect(compareHlc(h1, h2)).toBeLessThan(0);
  });
});

describe("receive", () => {
  it("lies after an event from a device with a fast clock", () => {
    // Device B is 2 minutes ahead
    const remote = tick(initialHlc(B), 120_000);
    const local = receive(tick(initialHlc(A), 1000), remote, 1000);
    const next = tick(local, 1001);
    expect(compareHlc(remote, local)).toBeLessThan(0);
    expect(compareHlc(remote, next)).toBeLessThan(0);
  });

  it("takes its own time when it is the furthest ahead", () => {
    const remote = tick(initialHlc(B), 1000);
    const local = receive(initialHlc(A), remote, 9000);
    expect(local).toEqual({ wall: 9000, counter: 0, node: A });
  });

  it("continues from the larger counter when all times are equal", () => {
    const local = { wall: 1000, counter: 2, node: A };
    const remote = { wall: 1000, counter: 7, node: B };
    expect(receive(local, remote, 1000)).toEqual({ wall: 1000, counter: 8, node: A });
  });
});

describe("compareHlc", () => {
  it("breaks ties by device ID", () => {
    const a = { wall: 1000, counter: 0, node: A };
    const b = { wall: 1000, counter: 0, node: B };
    expect(compareHlc(a, b)).toBeLessThan(0);
    expect(compareHlc(b, a)).toBeGreaterThan(0);
  });
});

describe("text form", () => {
  it("converts without loss", () => {
    const h = { wall: 1_766_687_000_000, counter: 42, node: A };
    expect(parseHlc(formatHlc(h))).toEqual(h);
  });

  it("sorts as text in the same order as compareHlc", () => {
    const values = [
      { wall: 9, counter: 0, node: A },
      { wall: 10, counter: 0, node: A },
      { wall: 10, counter: 1, node: A },
      { wall: 10, counter: 1, node: B },
      { wall: 1_766_687_000_000, counter: 0, node: A },
    ];
    const byText = [...values].sort((x, y) => (formatHlc(x) < formatHlc(y) ? -1 : 1));
    const byCompare = [...values].sort(compareHlc);
    expect(byText).toEqual(byCompare);
  });

  it("rejects invalid values", () => {
    expect(() => parseHlc("broken")).toThrow();
    expect(() => parseHlc("1|2|x")).toThrow();
    expect(() => initialHlc("a|b")).toThrow();
  });
});
