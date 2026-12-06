import { describe, expect, it } from "vitest";
import { bassRootFreq, degreeToFreq, degreeToMidi, midiToFreq, type KeyConfig } from "../src/music/scale";

describe("degreeToMidi (scale snapping)", () => {
  const cMajorOct4: KeyConfig = { root: 0, scale: "major", octave: 4 };

  it("maps degree 0 to the key's root note", () => {
    expect(degreeToMidi(cMajorOct4, 0)).toBe(60); // C4
  });

  it("maps in-scale degrees to the expected scale tones", () => {
    // C major: C D E F G A B -> 60 62 64 65 67 69 71
    expect(degreeToMidi(cMajorOct4, 1)).toBe(62);
    expect(degreeToMidi(cMajorOct4, 2)).toBe(64);
    expect(degreeToMidi(cMajorOct4, 4)).toBe(67);
    expect(degreeToMidi(cMajorOct4, 6)).toBe(71);
  });

  it("wraps around to the next octave once the degree exceeds the scale length", () => {
    expect(degreeToMidi(cMajorOct4, 7)).toBe(72); // 1 octave above root
    expect(degreeToMidi(cMajorOct4, 8)).toBe(74); // 1 octave above degree 1
  });

  it("handles negative degrees by stepping down into the previous octave", () => {
    expect(degreeToMidi(cMajorOct4, -1)).toBe(59); // B3, one scale step below C4
    expect(degreeToMidi(cMajorOct4, -7)).toBe(48); // exactly one octave below root
  });

  it("every integer degree always lands on a note within the scale's interval set (never an out-of-scale note)", () => {
    const root: KeyConfig = { root: 3, scale: "dorian", octave: 3 }; // D# dorian, arbitrary key
    for (let degree = -20; degree <= 20; degree++) {
      const midi = degreeToMidi(root, degree);
      const semitoneFromRoot = ((midi - (12 * (root.octave + 1) + root.root)) % 12 + 12) % 12;
      expect([0, 2, 3, 5, 7, 9, 10]).toContain(semitoneFromRoot); // dorian intervals
    }
  });

  it("changing the scale or root changes which notes degrees map to, but degree 0 is always the root", () => {
    const aMinorOct3: KeyConfig = { root: 9, scale: "naturalMinor", octave: 3 };
    expect(degreeToMidi(aMinorOct3, 0)).toBe(12 * 4 + 9); // A3
    expect(degreeToMidi(aMinorOct3, 2)).toBe(degreeToMidi(aMinorOct3, 0) + 3); // minor third above root
  });
});

describe("midiToFreq / degreeToFreq", () => {
  it("converts MIDI 69 (A4) to 440 Hz", () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 5);
  });

  it("degreeToFreq matches midiToFreq(degreeToMidi(...))", () => {
    const key: KeyConfig = { root: 0, scale: "majorPentatonic", octave: 4 };
    expect(degreeToFreq(key, 3)).toBeCloseTo(midiToFreq(degreeToMidi(key, 3)), 10);
  });
});

describe("bassRootFreq", () => {
  it("follows the current key's root, transposed down by the requested number of octaves", () => {
    const key: KeyConfig = { root: 0, scale: "major", octave: 4 };
    const oneOctaveDown = bassRootFreq(key, 1);
    const rootFreq = degreeToFreq(key, 0);
    expect(oneOctaveDown).toBeCloseTo(rootFreq / 2, 5);
  });

  it("changes when the key root changes, so the bass always matches the melody key", () => {
    const keyC: KeyConfig = { root: 0, scale: "major", octave: 4 };
    const keyG: KeyConfig = { root: 7, scale: "major", octave: 4 };
    expect(bassRootFreq(keyC, 2)).not.toBeCloseTo(bassRootFreq(keyG, 2), 2);
  });
});
