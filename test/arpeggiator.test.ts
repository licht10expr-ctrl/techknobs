import { describe, expect, it } from "vitest";
import { arpOctaveSequence, expandArpeggio } from "../src/music/arpeggiator";

describe("arpOctaveSequence", () => {
  it("'up' cycles 0..range-1 repeatedly", () => {
    expect(arpOctaveSequence("up", 3, 7)).toEqual([0, 1, 2, 0, 1, 2, 0]);
  });

  it("'down' cycles range-1..0 repeatedly", () => {
    expect(arpOctaveSequence("down", 3, 5)).toEqual([2, 1, 0, 2, 1]);
  });

  it("'updown' bounces between the ends without repeating them", () => {
    // range 3 -> period [0,1,2,1] repeating
    expect(arpOctaveSequence("updown", 3, 8)).toEqual([0, 1, 2, 1, 0, 1, 2, 1]);
  });

  it("'updown' with range 1 stays flat", () => {
    expect(arpOctaveSequence("updown", 1, 4)).toEqual([0, 0, 0, 0]);
  });

  it("'random' picks a deterministic index when given an injected RNG", () => {
    const values = [0, 0.4, 0.99, 0.5];
    let i = 0;
    const random = () => values[i++];
    // range 3: floor(0*3)=0, floor(0.4*3)=1, floor(0.99*3)=2 (clamped), floor(0.5*3)=1
    expect(arpOctaveSequence("random", 3, 4, random)).toEqual([0, 1, 2, 1]);
  });

  it("clamps range to at least 1 even if given 0 or a fraction", () => {
    expect(arpOctaveSequence("up", 0, 3)).toEqual([0, 0, 0]);
  });
});

describe("expandArpeggio", () => {
  it("splits a hit's duration into `rate` equally spaced notes starting at startTime", () => {
    const notes = expandArpeggio({ startTime: 10, duration: 1, rate: 4, mode: "up", range: 2 });
    expect(notes.map((n) => n.time)).toEqual([10, 10.25, 10.5, 10.75]);
    expect(notes.map((n) => n.octaveOffset)).toEqual([0, 1, 0, 1]);
  });

  it("rounds a fractional rate to the nearest integer and enforces at least 1", () => {
    const notes = expandArpeggio({ startTime: 0, duration: 2, rate: 2.6, mode: "up", range: 1 });
    expect(notes).toHaveLength(3);
    const zeroRate = expandArpeggio({ startTime: 0, duration: 2, rate: 0, mode: "up", range: 1 });
    expect(zeroRate).toHaveLength(1);
  });

  it("with rate 1, plays a single note at startTime regardless of mode", () => {
    const notes = expandArpeggio({ startTime: 5, duration: 0.5, rate: 1, mode: "down", range: 4 });
    expect(notes).toEqual([{ time: 5, octaveOffset: 3 }]);
  });
});
