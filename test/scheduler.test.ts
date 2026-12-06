import { describe, expect, it } from "vitest";
import { LookaheadScheduler, scheduleCycle, type PartPatternSource, type ScheduledHit } from "../src/audio/scheduler";
import { parsePattern } from "../src/pattern/pattern";

describe("scheduleCycle (pure time math, no AudioContext needed)", () => {
  const kick: PartPatternSource = { id: "kick", pattern: parsePattern("bd ~ bd ~"), density: 1 };

  it("places hits at absolute times relative to cycleStart", () => {
    const hits = scheduleCycle({ parts: [kick], cycleStart: 10, cycleDuration: 2, swing: 0, cycleIndex: 0 });
    expect(hits.map((h) => h.time)).toEqual([10, 11]);
    expect(hits.map((h) => h.stepIndex)).toEqual([0, 2]);
  });

  it("delays odd-indexed steps when swing is applied", () => {
    const hats: PartPatternSource = { id: "hat", pattern: parsePattern("hh hh hh hh"), density: 1 };
    const hits = scheduleCycle({ parts: [hats], cycleStart: 0, cycleDuration: 4, swing: 0.25, cycleIndex: 0 });
    // step duration = 1s. steps 1 and 3 (odd index) shift later by swing*stepDuration = 0.25s
    expect(hits.map((h) => h.time)).toEqual([0, 1.25, 2, 3.25]);
  });

  it("uses the injected random source to apply density probability deterministically", () => {
    const part: PartPatternSource = { id: "bass", pattern: parsePattern("x x x x"), density: 0.5 };
    const alwaysLow = () => 0.1; // 0.1 <= 0.5 density -> every hit survives
    const alwaysHigh = () => 0.9; // 0.9 > 0.5 density -> every hit dropped
    expect(scheduleCycle({ parts: [part], cycleStart: 0, cycleDuration: 4, swing: 0, cycleIndex: 0, random: alwaysLow })).toHaveLength(4);
    expect(scheduleCycle({ parts: [part], cycleStart: 0, cycleDuration: 4, swing: 0, cycleIndex: 0, random: alwaysHigh })).toHaveLength(0);
  });

  it("flattens nested groups into sub-step absolute times", () => {
    const part: PartPatternSource = { id: "noise", pattern: parsePattern("[x ~ x x] ~"), density: 1 };
    const hits = scheduleCycle({ parts: [part], cycleStart: 0, cycleDuration: 2, swing: 0, cycleIndex: 0 });
    // slot 0 (0..1s) subdivided into 4: x(0), rest, x(0.5), x(0.75); slot 1 is rest
    expect(hits.map((h) => h.time)).toEqual([0, 0.5, 0.75]);
  });

  it("every hit defaults to pan 0 when no transform is given (back-compat)", () => {
    const hits = scheduleCycle({ parts: [kick], cycleStart: 0, cycleDuration: 2, swing: 0, cycleIndex: 0 });
    expect(hits.every((h) => h.pan === 0)).toBe(true);
  });

  it("applies a part's chop transform before computing hit times", () => {
    const part: PartPatternSource = {
      id: "break",
      pattern: parsePattern("k"),
      density: 1,
      transform: { chop: 4, scramble: 0, everyEnabled: false, everyN: 4, everyTransform: "fast2", jux: false, irandEnabled: false, irandRange: 8 },
    };
    const hits = scheduleCycle({ parts: [part], cycleStart: 0, cycleDuration: 4, swing: 0, cycleIndex: 0 });
    expect(hits.map((h) => h.time)).toEqual([0, 1, 2, 3]);
    expect(hits.every((h) => h.label === "k")).toBe(true);
  });

  it("only applies the every-N payload on matching cycles", () => {
    const part: PartPatternSource = {
      id: "break",
      pattern: parsePattern("k ~"),
      density: 1,
      transform: { chop: 1, scramble: 0, everyEnabled: true, everyN: 2, everyTransform: "fast2", jux: false, irandEnabled: false, irandRange: 8 },
    };
    // cycle 0 (0 % 2 === 0): fast2 doubles the single "k ~" hit into two half-length repeats
    const cycle0 = scheduleCycle({ parts: [part], cycleStart: 0, cycleDuration: 4, swing: 0, cycleIndex: 0 });
    expect(cycle0.map((h) => h.time)).toEqual([0, 2]);
    // cycle 1: every-2 doesn't trigger, plain single hit
    const cycle1 = scheduleCycle({ parts: [part], cycleStart: 0, cycleDuration: 4, swing: 0, cycleIndex: 1 });
    expect(cycle1.map((h) => h.time)).toEqual([0]);
  });

  it("jux duplicates each hit to pan -1 (original) and pan 1 (reversed)", () => {
    const part: PartPatternSource = {
      id: "melody",
      pattern: parsePattern("x ~"),
      density: 1,
      transform: { chop: 1, scramble: 0, everyEnabled: false, everyN: 4, everyTransform: "fast2", jux: true, irandEnabled: false, irandRange: 8 },
    };
    const hits = scheduleCycle({ parts: [part], cycleStart: 0, cycleDuration: 2, swing: 0, cycleIndex: 0 });
    const left = hits.filter((h) => h.pan === -1);
    const right = hits.filter((h) => h.pan === 1);
    expect(left.map((h) => h.time)).toEqual([0]); // original: hit at step 0
    expect(right.map((h) => h.time)).toEqual([1]); // reversed: mirrored to the second half
  });
});

/**
 * LookaheadScheduler を "A Tale of Two Clocks" どおりに、実際の AudioContext を使わず
 * 手動で進める疑似クロックで駆動する。setInterval のジッタがあっても発音時刻自体が
 * ズレないことを、tick の呼び出しタイミングをバラバラにして確認する。
 */
describe("LookaheadScheduler with a mocked clock", () => {
  function makeScheduler(getParts: () => PartPatternSource[], onSchedule: (h: ScheduledHit[]) => void) {
    return new LookaheadScheduler({
      lookahead: 0.15,
      getBpm: () => 120, // 0.5s/beat -> 2s/cycle (4 beats)
      getSwing: () => 0,
      getParts,
      onSchedule,
    });
  }

  it("schedules each cycle exactly once as the mocked clock advances, regardless of tick jitter", () => {
    const pattern = parsePattern("bd ~ bd ~");
    const scheduled: ScheduledHit[] = [];
    const scheduler = makeScheduler(
      () => [{ id: "kick", pattern, density: 1 }],
      (hits) => scheduled.push(...hits),
    );

    scheduler.start(0);

    // 不均一な間隔で tick を呼ぶ (実際の setInterval のジッタを模している)。
    const tickTimes = [0, 0.03, 0.09, 0.2, 0.37, 0.55, 0.9, 1.1, 1.4, 1.7, 1.86, 1.95, 2.01, 2.2, 3.9, 4.05];
    for (const t of tickTimes) scheduler.tick(t);

    const times = scheduled.map((h) => h.time);
    // cycle0: 0,1  cycle1: 2,3  cycle2: 4,5 -- 絶対時刻はジッタの影響を受けず一定。
    expect(times).toEqual([0, 1, 2, 3, 4, 5]);
    // 重複スケジュールが起きていない。
    expect(new Set(times).size).toBe(times.length);
  });

  it("does not schedule anything before the lookahead horizon reaches a cycle", () => {
    const pattern = parsePattern("bd");
    const scheduled: ScheduledHit[] = [];
    const scheduler = makeScheduler(
      () => [{ id: "kick", pattern, density: 1 }],
      (hits) => scheduled.push(...hits),
    );
    scheduler.start(10);
    scheduler.tick(10); // horizon = 10.15, cycle starting at 10 schedules immediately
    expect(scheduled).toHaveLength(1);
    scheduled.length = 0;
    scheduler.tick(10.05); // next cycle starts at 14 (2s cycle) -- far beyond horizon
    expect(scheduled).toHaveLength(0);
  });

  it("picks up a live pattern change for the next cycle without affecting already-scheduled hits", () => {
    let pattern = parsePattern("bd ~ bd ~");
    const scheduled: ScheduledHit[] = [];
    const scheduler = makeScheduler(
      () => [{ id: "kick", pattern, density: 1 }],
      (hits) => scheduled.push(...hits),
    );

    scheduler.start(0);
    scheduler.tick(0); // schedules cycle0 with the original pattern -> hits at 0, 1

    pattern = parsePattern("bd*4"); // live edit, like typing in the pattern box mid-playback

    scheduler.tick(2); // schedules cycle1 with the new pattern -> 4 evenly spaced hits

    const cycle0 = scheduled.filter((h) => h.cycle === 0).map((h) => h.time);
    const cycle1 = scheduled.filter((h) => h.cycle === 1).map((h) => h.time);
    expect(cycle0).toEqual([0, 1]);
    expect(cycle1).toEqual([2, 2.5, 3, 3.5]);
  });

  it("stop() prevents further scheduling until start() is called again", () => {
    const pattern = parsePattern("bd");
    const scheduled: ScheduledHit[] = [];
    const scheduler = makeScheduler(
      () => [{ id: "kick", pattern, density: 1 }],
      (hits) => scheduled.push(...hits),
    );
    scheduler.start(0);
    scheduler.tick(0);
    expect(scheduled).toHaveLength(1);
    scheduler.stop();
    scheduler.tick(100);
    expect(scheduled).toHaveLength(1); // 止めた後は増えない
  });
});
