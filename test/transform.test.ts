import { describe, expect, it } from "vitest";
import {
  applyEvery,
  applyTransforms,
  chop,
  defaultTransformConfig,
  degradeBy,
  fast,
  irand,
  parseTransformDirectives,
  reverse,
  scramble,
  stringifyTransformDirectives,
  type TransformConfig,
} from "../src/pattern/transform";
import type { FlatHit } from "../src/pattern/pattern";

function seq(values: number[]): () => number {
  let i = 0;
  return () => values[i++];
}

describe("fast", () => {
  it("compresses the pattern into 1/N and repeats it N times", () => {
    const hits: FlatHit[] = [
      { start: 0, duration: 0.5, label: "a" },
      { start: 0.5, duration: 0.5, label: "b" },
    ];
    expect(fast(hits, 2)).toEqual([
      { start: 0, duration: 0.25, label: "a" },
      { start: 0.25, duration: 0.25, label: "b" },
      { start: 0.5, duration: 0.25, label: "a" },
      { start: 0.75, duration: 0.25, label: "b" },
    ]);
  });

  it("is a no-op for factor <= 1", () => {
    const hits: FlatHit[] = [{ start: 0, duration: 1, label: "a" }];
    expect(fast(hits, 1)).toBe(hits);
    expect(fast(hits, 0)).toBe(hits);
  });
});

describe("reverse", () => {
  it("mirrors each hit's start time around the cycle midpoint", () => {
    const hits: FlatHit[] = [
      { start: 0, duration: 0.25, label: "a" },
      { start: 0.5, duration: 0.25, label: "b" },
    ];
    expect(reverse(hits)).toEqual([
      { start: 0.75, duration: 0.25, label: "a" },
      { start: 0.25, duration: 0.25, label: "b" },
    ]);
  });
});

describe("chop", () => {
  it("subdivides each hit into N equal micro-hits, preserving the label", () => {
    const hits: FlatHit[] = [{ start: 0, duration: 1, label: "k" }];
    expect(chop(hits, 4)).toEqual([
      { start: 0, duration: 0.25, label: "k" },
      { start: 0.25, duration: 0.25, label: "k" },
      { start: 0.5, duration: 0.25, label: "k" },
      { start: 0.75, duration: 0.25, label: "k" },
    ]);
  });

  it("is a no-op for n <= 1", () => {
    const hits: FlatHit[] = [{ start: 0, duration: 1, label: "k" }];
    expect(chop(hits, 1)).toBe(hits);
  });
});

describe("scramble", () => {
  it("transplants whole windows according to a deterministic random source", () => {
    const hits: FlatHit[] = [
      { start: 0, duration: 0.25, label: "0" },
      { start: 0.25, duration: 0.25, label: "1" },
      { start: 0.5, duration: 0.25, label: "2" },
      { start: 0.75, duration: 0.25, label: "3" },
    ];
    // dest0<-src0, dest1<-src3, dest2<-src1, dest3<-src2
    const random = seq([0.1, 0.9, 0.4, 0.6]);
    expect(scramble(hits, 4, random)).toEqual([
      { start: 0, duration: 0.25, label: "0" },
      { start: 0.25, duration: 0.25, label: "3" },
      { start: 0.5, duration: 0.25, label: "1" },
      { start: 0.75, duration: 0.25, label: "2" },
    ]);
  });

  it("is a no-op for slices <= 1", () => {
    const hits: FlatHit[] = [{ start: 0, duration: 1, label: "k" }];
    expect(scramble(hits, 1)).toBe(hits);
    expect(scramble(hits, 0)).toBe(hits);
  });
});

describe("degradeBy", () => {
  it("drops hits with probability `amount` using the injected random source", () => {
    const hits: FlatHit[] = [
      { start: 0, duration: 0.25, label: "0" },
      { start: 0.25, duration: 0.25, label: "1" },
      { start: 0.5, duration: 0.25, label: "2" },
      { start: 0.75, duration: 0.25, label: "3" },
    ];
    const random = seq([0.1, 0.6, 0.4, 0.9]); // keep if random() >= 0.5
    expect(degradeBy(hits, 0.5, random)).toEqual([
      { start: 0.25, duration: 0.25, label: "1" },
      { start: 0.75, duration: 0.25, label: "3" },
    ]);
  });

  it("is a no-op at amount 0 and drops everything at amount 1", () => {
    const hits: FlatHit[] = [{ start: 0, duration: 1, label: "k" }];
    expect(degradeBy(hits, 0)).toBe(hits);
    expect(degradeBy(hits, 1)).toEqual([]);
  });
});

describe("irand", () => {
  it("replaces each hit's label with a random integer string in [0, range)", () => {
    const hits: FlatHit[] = [
      { start: 0, duration: 0.33, label: "0" },
      { start: 0.33, duration: 0.33, label: "0" },
      { start: 0.66, duration: 0.34, label: "0" },
    ];
    const random = seq([0.1, 0.9, 0.5]); // floor(*4) -> 0, 3, 2
    expect(irand(hits, 4, random).map((h) => h.label)).toEqual(["0", "3", "2"]);
    // timing untouched
    expect(irand(hits, 4, random).map((h) => h.start)).toEqual([0, 0.33, 0.66]);
  });
});

describe("applyEvery", () => {
  const hits: FlatHit[] = [{ start: 0.25, duration: 0.5, label: "x" }];

  it("applies the transform only on cycles that are multiples of N", () => {
    expect(applyEvery(hits, 0, 4, "rev")).toEqual([{ start: 0.25, duration: 0.5, label: "x" }]);
    expect(applyEvery(hits, 4, 4, "rev")).toEqual([{ start: 0.25, duration: 0.5, label: "x" }]);
    expect(applyEvery(hits, 1, 4, "rev")).toBe(hits);
    expect(applyEvery(hits, 2, 4, "rev")).toBe(hits);
  });

  it("supports fast2 and chop16 as the every payload too", () => {
    expect(applyEvery(hits, 0, 1, "fast2")).toHaveLength(2);
    expect(applyEvery(hits, 0, 1, "chop16")).toHaveLength(16);
  });
});

describe("applyTransforms (full pipeline)", () => {
  it("composes chop -> every -> scramble in order", () => {
    const hits: FlatHit[] = [{ start: 0, duration: 1, label: "x" }];
    const config = { chop: 2, scramble: 0, everyEnabled: true, everyN: 2, everyTransform: "rev" as const };

    // cycle 0 is eligible for `every`: chop(2) then reverse
    expect(applyTransforms(hits, 0, config)).toEqual([
      { start: 0.5, duration: 0.5, label: "x" },
      { start: 0, duration: 0.5, label: "x" },
    ]);

    // cycle 1 is not eligible: only chop applies
    expect(applyTransforms(hits, 1, config)).toEqual([
      { start: 0, duration: 0.5, label: "x" },
      { start: 0.5, duration: 0.5, label: "x" },
    ]);
  });

  it("applies irand last, after the geometric transforms", () => {
    const hits: FlatHit[] = [
      { start: 0, duration: 0.5, label: "3" },
      { start: 0.5, duration: 0.5, label: "3" },
    ];
    const config = {
      chop: 1,
      scramble: 0,
      everyEnabled: false,
      everyN: 4,
      everyTransform: "fast2" as const,
      irandEnabled: true,
      irandRange: 4,
    };
    const random = seq([0.1, 0.9]);
    const out = applyTransforms(hits, 0, config, random);
    // timing untouched by irand, only labels re-rolled
    expect(out.map((h) => h.start)).toEqual([0, 0.5]);
    expect(out.map((h) => h.label)).toEqual(["0", "3"]);
  });

  it("leaves labels untouched when irandEnabled is omitted (optional field)", () => {
    const hits: FlatHit[] = [{ start: 0, duration: 1, label: "k" }];
    const config = { chop: 1, scramble: 0, everyEnabled: false, everyN: 4, everyTransform: "fast2" as const };
    expect(applyTransforms(hits, 0, config)).toBe(hits);
  });
});

describe("parseTransformDirectives", () => {
  it("parses an empty line as no directives", () => {
    expect(parseTransformDirectives("")).toEqual({});
    expect(parseTransformDirectives("   ")).toEqual({});
  });

  it("parses a single chop directive", () => {
    expect(parseTransformDirectives("chop 16")).toEqual({ chop: 16 });
  });

  it("parses every N plus a transform keyword", () => {
    expect(parseTransformDirectives("every 4 fast2")).toEqual({
      everyEnabled: true,
      everyN: 4,
      everyTransform: "fast2",
    });
  });

  it("parses a full combination of directives regardless of order", () => {
    expect(parseTransformDirectives("every 3 chop16 chop 16 scramble 8 jux irand 8 degrade 0.2")).toEqual({
      everyEnabled: true,
      everyN: 3,
      everyTransform: "chop16",
      chop: 16,
      scramble: 8,
      jux: true,
      irandEnabled: true,
      irandRange: 8,
      degrade: 0.2,
    });
  });

  it("returns null for unknown tokens", () => {
    expect(parseTransformDirectives("foo")).toBeNull();
    expect(parseTransformDirectives("chop")).toBeNull(); // missing number
    expect(parseTransformDirectives("chop abc")).toBeNull(); // not a number
    expect(parseTransformDirectives("degrade 1.5")).toBeNull(); // out of 0..1 range
  });
});

describe("stringifyTransformDirectives", () => {
  it("round-trips a populated config back to directive text", () => {
    const config: TransformConfig = {
      chop: 16,
      scramble: 8,
      everyEnabled: true,
      everyN: 3,
      everyTransform: "rev",
      jux: true,
      irandEnabled: true,
      irandRange: 8,
    };
    expect(stringifyTransformDirectives(config)).toBe("chop 16 every 3 rev scramble 8 jux irand 8");
  });

  it("produces an empty string for the default (all-off) config", () => {
    expect(stringifyTransformDirectives(defaultTransformConfig())).toBe("");
  });
});
