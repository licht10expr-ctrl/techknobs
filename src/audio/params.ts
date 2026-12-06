/**
 * つまみのノブ位置 (0..1) を実際のオーディオパラメータにマッピングする関数群。
 * パートごとに気持ちいい値域を変えている。
 */

export type PartKind = "kick" | "hat" | "bass" | "noise" | "melody" | "break";

const CUTOFF_RANGE_HZ: Record<PartKind, [number, number]> = {
  kick: [40, 2000],
  hat: [800, 16000],
  bass: [80, 6000],
  noise: [100, 9000],
  melody: [300, 9000],
  break: [150, 10000],
};

const RESONANCE_RANGE: Record<PartKind, [number, number]> = {
  kick: [0.3, 8],
  hat: [0.3, 12],
  bass: [0.5, 24],
  noise: [0.3, 14],
  melody: [0.3, 16],
  break: [0.3, 14],
};

const DECAY_RANGE_SEC: Record<PartKind, [number, number]> = {
  kick: [0.08, 0.7],
  hat: [0.02, 0.35],
  bass: [0.05, 1.0],
  noise: [0.15, 4.0],
  melody: [0.05, 0.9],
  break: [0.03, 0.4],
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

/** ディレイタイムの同期分割 (Tidal の delaytime と同じく "1サイクル(1小節)に対する割合")。 */
export type DelayTimeMode = "1/16" | "1/8" | "1/4" | "1/3";

const DELAY_TIME_FRACTIONS: Record<DelayTimeMode, number> = {
  "1/16": 1 / 16,
  "1/8": 1 / 8,
  "1/4": 1 / 4,
  "1/3": 1 / 3,
};

/** ディレイタイムは BPM にシンクさせる。既定 (1/8) は従来どおり8分音符相当。 */
export function mapDelayTime(bpm: number, mode: DelayTimeMode = "1/8"): number {
  const cycleDuration = (60 / Math.max(1, bpm)) * 4; // 1サイクル = 4拍
  return DELAY_TIME_FRACTIONS[mode] * cycleDuration;
}

/** リバーブの "room/size": ノブ位置 (0..1) をインパルス長 (秒) にマッピングする。 */
export function mapReverbSize(knob: number): number {
  return lerp(0.4, 4.5, knob);
}

/**
 * cutoff の sine LFO の揺れ幅 (Hz の低域/高域)。width=0 でほぼ揺れなし、
 * width=1 で既定レンジ (800〜10000Hz 付近、参考資料の `range 800 10000` に一致) いっぱいに揺れる。
 */
export function lfoRangeHz(width: number): [number, number] {
  const low = 800;
  const high = 10000;
  const center = (low + high) / 2;
  const halfSpread = ((high - low) / 2) * Math.max(0, Math.min(1, width));
  return [center - halfSpread, center + halfSpread];
}
