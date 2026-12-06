import { describe, expect, it } from "vitest";
import {
  flattenPattern,
  parsePattern,
  PatternParseError,
  stringifyPattern,
  topLevelStepCount,
  tryParsePattern,
} from "../src/pattern/pattern";

describe("parsePattern", () => {
  it("parses rests and hits", () => {
    const pattern = parsePattern("~ hh");
    expect(pattern).toEqual([{ type: "rest" }, { type: "hit", label: "hh" }]);
    expect(topLevelStepCount(pattern)).toBe(2);
  });

  it("parses repeat shorthand bd*4 as a 4-way subdivision", () => {
    const pattern = parsePattern("bd*4");
    expect(pattern).toHaveLength(1);
    expect(pattern[0]).toEqual({
      type: "group",
      children: [
        { type: "hit", label: "bd" },
        { type: "hit", label: "bd" },
        { type: "hit", label: "bd" },
        { type: "hit", label: "bd" },
      ],
    });
  });

  it("parses nested groups like [x ~ x x]", () => {
    const pattern = parsePattern("[x ~ x x]");
    expect(pattern).toEqual([
      {
        type: "group",
        children: [
          { type: "hit", label: "x" },
          { type: "rest" },
          { type: "hit", label: "x" },
          { type: "hit", label: "x" },
        ],
      },
    ]);
  });

  it("parses a mix of tokens in sequence", () => {
    const pattern = parsePattern("bd ~ [hh hh] bd*2");
    expect(topLevelStepCount(pattern)).toBe(4);
  });

  it("throws on malformed input", () => {
    expect(() => parsePattern("")).toThrow(PatternParseError);
    expect(() => parsePattern("[x x")).toThrow(PatternParseError);
    expect(() => parsePattern("x]")).toThrow(PatternParseError);
    expect(() => parsePattern("bd*0")).toThrow(PatternParseError);
    expect(() => parsePattern("bd!!")).toThrow(PatternParseError);
  });

  it("tryParsePattern returns null instead of throwing", () => {
    expect(tryParsePattern("[[[")).toBeNull();
    expect(tryParsePattern("bd ~ bd")).not.toBeNull();
  });
});

describe("flattenPattern", () => {
  it("places each top-level token at an equal time slice", () => {
    const hits = flattenPattern(parsePattern("bd ~ bd ~"));
    expect(hits).toEqual([
      { start: 0, duration: 0.25, label: "bd" },
      { start: 0.5, duration: 0.25, label: "bd" },
    ]);
  });

  it("subdivides bd*4 evenly across the whole cycle", () => {
    const hits = flattenPattern(parsePattern("bd*4"));
    expect(hits.map((h) => h.start)).toEqual([0, 0.25, 0.5, 0.75]);
    expect(hits.every((h) => h.duration === 0.25)).toBe(true);
  });

  it("subdivides a bracketed group within its own slot", () => {
    // 2 top-level slots: "[x ~ x x]" (slot 0, split into 4) and "hh" (slot 1)
    const hits = flattenPattern(parsePattern("[x ~ x x] hh"));
    expect(hits).toEqual([
      { start: 0, duration: 0.125, label: "x" },
      { start: 0.25, duration: 0.125, label: "x" },
      { start: 0.375, duration: 0.125, label: "x" },
      { start: 0.5, duration: 0.5, label: "hh" },
    ]);
  });
});

describe("stringifyPattern", () => {
  it("round-trips simple sequences", () => {
    expect(stringifyPattern(parsePattern("bd ~ bd ~"))).toBe("bd ~ bd ~");
  });

  it("collapses uniform repeat groups back to the *N shorthand", () => {
    expect(stringifyPattern(parsePattern("bd*4"))).toBe("bd*4");
  });

  it("round-trips bracket groups verbatim when mixed", () => {
    expect(stringifyPattern(parsePattern("[x ~ x x]"))).toBe("[x ~ x x]");
  });
});
