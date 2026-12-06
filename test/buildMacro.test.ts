import { describe, expect, it } from "vitest";
import { computeBuildPreset } from "../src/state/buildMacro";

describe("computeBuildPreset", () => {
  it("starts sparse at t=0", () => {
    const p = computeBuildPreset(0);
    expect(p.masterFilterCutoff).toBeCloseTo(0.3, 5);
    expect(p.breakChop).toBe(1);
    expect(p.breakScramble).toBe(0);
    expect(p.breakEveryEnabled).toBe(false);
    expect(p.melodyJux).toBe(false);
  });

  it("is at a dense climax at t=1", () => {
    const p = computeBuildPreset(1);
    expect(p.masterFilterCutoff).toBeCloseTo(0.95, 5);
    expect(p.breakChop).toBe(24);
    expect(p.breakScramble).toBe(8);
    expect(p.breakEveryEnabled).toBe(true);
    expect(p.melodyJux).toBe(true);
  });

  it("interpolates monotonically in between", () => {
    const low = computeBuildPreset(0.2);
    const mid = computeBuildPreset(0.5);
    const high = computeBuildPreset(0.8);
    expect(low.masterFilterCutoff).toBeLessThan(mid.masterFilterCutoff);
    expect(mid.masterFilterCutoff).toBeLessThan(high.masterFilterCutoff);
    expect(low.breakChop).toBeLessThanOrEqual(mid.breakChop);
    expect(mid.breakChop).toBeLessThanOrEqual(high.breakChop);
    // reverb send tightens (decreases) while filter opens up
    expect(low.masterReverbSend).toBeGreaterThan(mid.masterReverbSend);
    expect(mid.masterReverbSend).toBeGreaterThan(high.masterReverbSend);
  });

  it("clamps out-of-range input", () => {
    expect(computeBuildPreset(-1)).toEqual(computeBuildPreset(0));
    expect(computeBuildPreset(2)).toEqual(computeBuildPreset(1));
  });

  it("toggles boolean thresholds at the documented crossover points", () => {
    expect(computeBuildPreset(0.6).breakEveryEnabled).toBe(false);
    expect(computeBuildPreset(0.61).breakEveryEnabled).toBe(true);
    expect(computeBuildPreset(0.7).melodyJux).toBe(false);
    expect(computeBuildPreset(0.71).melodyJux).toBe(true);
  });
});
