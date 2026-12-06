/**
 * つまみのノブ位置 (0..1) を実際のオーディオパラメータにマッピングする関数群。
 * パートごとに気持ちいい値域を変えている。
 */

export type PartKind = "kick" | "hat" | "bass" | "noise" | "melody";

const CUTOFF_RANGE_HZ: Record<PartKind, [number, number]> = {
  kick: [40, 2000],
  hat: [800, 16000],
  bass: [80, 6000],
  noise: [100, 9000],
  melody: [300, 9000],
};

const RESONANCE_RANGE: Record<PartKind, [number, number]> = {
  kick: [0.3, 8],
  hat: [0.3, 12],
  bass: [0.5, 24],
  noise: [0.3, 14],
  melody: [0.3, 16],
};

const DECAY_RANGE_SEC: Record<PartKind, [number, number]> = {
  kick: [0.08, 0.7],
  hat: [0.02, 0.35],
  bass: [0.05, 1.0],
  noise: [0.15, 4.0],
  melody: [0.05, 0.9],
};

function lerpLog(min: number, max: number, t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return min * Math.pow(max / min, clamped);
}

function lerp(min: number, max: number, t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return min + (max - min) * clamped;
}

export function mapCutoff(kind: PartKind, knob: number): number {
  const [min, max] = CUTOFF_RANGE_HZ[kind];
  return lerpLog(min, max, knob);
}

export function mapResonance(kind: PartKind, knob: number): number {
  const [min, max] = RESONANCE_RANGE[kind];
  return lerp(min, max, knob);
}

export function mapDecay(kind: PartKind, knob: number): number {
  const [min, max] = DECAY_RANGE_SEC[kind];
  return lerp(min, max, knob);
}

/** マスターフィルターのカットオフ (ローパス、曲全体にかける用)。 */
export function mapMasterCutoff(knob: number): number {
  return lerpLog(120, 18000, knob);
}

export function mapMasterResonance(knob: number): number {
  return lerp(0.3, 10, knob);
}

/** ディレイタイムは BPM にシンクさせる (8分音符)。 */
export function mapDelayTime(bpm: number): number {
  const secondsPerBeat = 60 / Math.max(1, bpm);
  return secondsPerBeat / 2;
}
