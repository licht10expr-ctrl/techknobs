import { describe, expect, it } from "vitest";
import { lfoRangeHz, mapDelayTime, mapReverbSize } from "../src/audio/params";

describe("mapDelayTime", () => {
  it("defaults to 1/8 of a cycle (matches the previous hardcoded eighth-note behavior)", () => {
    // 120bpm -> 0.5s/beat -> 2s/cycle -> 1/8 cycle = 0.25s (same as the old secondsPerBeat/2)
    expect(mapDelayTime(120)).toBeCloseTo(0.25, 10);
  });

  it("supports a 1/3-cycle division for triplet-style delays", () => {
    // 60bpm -> 4s/cycle -> 1/3 cycle ≈ 1.333s
    expect(mapDelayTime(60, "1/3")).toBeCloseTo(4 / 3, 10);
  });

  it("scales all modes proportionally to cycle duration", () => {
    expect(mapDelayTime(120, "1/16")).toBeCloseTo(mapDelayTime(120, "1/8") / 2, 10);
    expect(mapDelayTime(120, "1/4")).toBeCloseTo(mapDelayTime(120, "1/8") * 2, 10);
  });
});

describe("mapReverbSize", () => {
  it("maps 0..1 to a reasonable impulse-duration range in seconds", () => {
    expect(mapReverbSize(0)).toBeCloseTo(0.4, 5);
    expect(mapReverbSize(1)).toBeCloseTo(4.5, 5);
  });
});

describe("lfoRangeHz", () => {
  it("collapses to a single point at width 0", () => {
    const [low, high] = lfoRangeHz(0);
    expect(low).toBeCloseTo(high, 5);
  });

  it("spans the full 800-10000Hz reference range at width 1", () => {
    const [low, high] = lfoRangeHz(1);
    expect(low).toBeCloseTo(800, 5);
    expect(high).toBeCloseTo(10000, 5);
  });
});
