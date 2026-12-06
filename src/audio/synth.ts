import { mapCutoff, mapDecay, mapResonance, type PartKind } from "./params";
import { getFormant, type Vowel } from "./vowel";

/** 1ヒット分のトリガーに渡すパラメータ (ノブ位置 0..1)。 */
export interface TriggerParams {
  cutoff: number;
  resonance: number;
  decay: number;
  /** アクセント等、将来の拡張用に 0..1 の強さを渡せるようにしておく。 */
  velocity?: number;
  /** Hz。ピッチを持つパート (ベース/メロディ) で、キー/スケールから計算した周波数を渡す。 */
  frequency?: number;
  /** -1(左)..1(右)。省略時は中央(0)。jux (ステレオ拡張) 用。 */
  pan?: number;
  /** メロディパートのみ: 母音フォルマントフィルタ。"off" または未指定で無効。 */
  vowel?: Vowel;
  /** パターンのヒットラベル。break パートがキック/スネア/ハットを選ぶのに使う。 */
  label?: string;
  /** Hz。指定があれば cutoff ノブの代わりにこの値を使う (sine LFO によるカットオフ揺らし用)。 */
  cutoffHzOverride?: number;
}

function resolveCutoffHz(kind: PartKind, p: TriggerParams): number {
  return p.cutoffHzOverride ?? mapCutoff(kind, p.cutoff);
}

/** 発音の最終段で pan を適用する共通ヘルパー。常に 1 ノード分のオーバーヘッドで済む。 */
function connectWithPan(ctx: AudioContext, source: AudioNode, destination: AudioNode, pan: number | undefined): void {
  if (!pan) {
    source.connect(destination);
    return;
  }
  const panner = ctx.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, pan));
  source.connect(panner);
  panner.connect(destination);
}

const noiseBufferCache = new WeakMap<AudioContext, AudioBuffer>();

/** ホワイトノイズバッファをコンテキストごとに1回だけ生成して再利用する。 */
function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const cached = noiseBufferCache.get(ctx);
  if (cached) return cached;
  const length = Math.ceil(ctx.sampleRate * 2);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBufferCache.set(ctx, buffer);
  return buffer;
}

function scheduleStop(node: { stop: (t: number) => void }, time: number): void {
  try {
    node.stop(time);
  } catch {
    // すでに停止済み等は無視する
  }
}

/** キック: サイン波のピッチ+ゲインエンベロープ。 */
export function triggerKick(ctx: AudioContext, destination: AudioNode, time: number, p: TriggerParams): void {
  const decaySec = mapDecay("kick", p.decay);
  const velocity = p.velocity ?? 1;

  const osc = ctx.createOscillator();
  osc.type = "sine";
  const pitchDecay = Math.max(0.025, decaySec * 0.35);
  osc.frequency.setValueAtTime(mapCutoff("kick", 0.55) + 60, time);
  osc.frequency.exponentialRampToValueAtTime(40, time + pitchDecay);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = resolveCutoffHz("kick", p);
  filter.Q.value = mapResonance("kick", p.resonance);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(velocity, time + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

  osc.connect(filter);
  filter.connect(gain);
  connectWithPan(ctx, gain, destination, p.pan);

  osc.start(time);
  scheduleStop(osc, time + decaySec + 0.05);
}

/** ハット/ノイズパーカッション: ホワイトノイズ+ハイパス。 */
export function triggerHat(ctx: AudioContext, destination: AudioNode, time: number, p: TriggerParams): void {
  const decaySec = mapDecay("hat", p.decay);
  const velocity = p.velocity ?? 1;

  const source = ctx.createBufferSource();
  source.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = resolveCutoffHz("hat", p);
  filter.Q.value = mapResonance("hat", p.resonance);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(velocity, time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

  source.connect(filter);
  filter.connect(gain);
  connectWithPan(ctx, gain, destination, p.pan);

  source.start(time);
  scheduleStop(source, time + decaySec + 0.05);
}

/** ベース/アシッドシンス: ソー波+フィルターエンベロープでスクイーズ感を出す。 */
export function triggerBass(ctx: AudioContext, destination: AudioNode, time: number, p: TriggerParams): void {
  const decaySec = mapDecay("bass", p.decay);
  const velocity = p.velocity ?? 1;
  const baseCutoff = resolveCutoffHz("bass", p);

  const osc = ctx.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.value = p.frequency ?? 55; // キーのルート音 (未指定時は A1 にフォールバック)

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = mapResonance("bass", p.resonance);
  filter.frequency.setValueAtTime(Math.min(18000, baseCutoff * 2.2), time);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, baseCutoff * 0.35), time + decaySec);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(velocity, time + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

  osc.connect(filter);
  filter.connect(gain);
  connectWithPan(ctx, gain, destination, p.pan);

  osc.start(time);
  scheduleStop(osc, time + decaySec + 0.05);
}

/** メロディ/リード/アルペジオ用シンセ: 2つの微デチューンしたオシレーターでプラック感を出す。 */
export function triggerMelody(ctx: AudioContext, destination: AudioNode, time: number, p: TriggerParams): void {
  const decaySec = mapDecay("melody", p.decay);
  const velocity = p.velocity ?? 1;
  const freq = p.frequency ?? 440;

  const osc1 = ctx.createOscillator();
  osc1.type = "sawtooth";
  osc1.frequency.value = freq;

  const osc2 = ctx.createOscillator();
  osc2.type = "square";
  osc2.frequency.value = freq * 1.003; // わずかにデチューンして厚みを出す

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, velocity * 0.8), time + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

  if (p.vowel && p.vowel !== "off") {
    // 母音モード: 通常のローパスの代わりに F1/F2 の2バンドパスを並列合成する。
    const formant = getFormant(p.vowel);
    const band1 = ctx.createBiquadFilter();
    band1.type = "bandpass";
    band1.frequency.value = formant.f1;
    band1.Q.value = 8;
    const band2 = ctx.createBiquadFilter();
    band2.type = "bandpass";
    band2.frequency.value = formant.f2;
    band2.Q.value = 10;

    osc1.connect(band1);
    osc1.connect(band2);
    osc2.connect(band1);
    osc2.connect(band2);
    band1.connect(gain);
    band2.connect(gain);
  } else {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = resolveCutoffHz("melody", p);
    filter.Q.value = mapResonance("melody", p.resonance);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
  }

  connectWithPan(ctx, gain, destination, p.pan);

  osc1.start(time);
  osc2.start(time);
  scheduleStop(osc1, time + decaySec + 0.05);
  scheduleStop(osc2, time + decaySec + 0.05);
}

/** ノイズテクスチャ/ライザー: 長めのノイズにバンドパスとスローアタックをかけて質感を出す。 */
export function triggerNoiseTexture(
  ctx: AudioContext,
  destination: AudioNode,
  time: number,
  p: TriggerParams,
): void {
  const decaySec = mapDecay("noise", p.decay);
  const velocity = p.velocity ?? 1;
  const baseCutoff = resolveCutoffHz("noise", p);

  const source = ctx.createBufferSource();
  source.buffer = getNoiseBuffer(ctx);
  source.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = mapResonance("noise", p.resonance);
  filter.frequency.setValueAtTime(Math.max(60, baseCutoff * 0.5), time);
  filter.frequency.exponentialRampToValueAtTime(Math.min(18000, baseCutoff * 1.6), time + decaySec);

  const gain = ctx.createGain();
  const attack = Math.max(0.01, decaySec * 0.3);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(velocity, time + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

  source.connect(filter);
  filter.connect(gain);
  connectWithPan(ctx, gain, destination, p.pan);

  source.start(time);
  scheduleStop(source, time + decaySec + 0.1);
}

/**
 * 合成ブレイクビート/ドラムチョップ用。ラベルの頭文字でキック("k")/スネア("s")/
 * ハット(それ以外, 既定 "h") のどれを鳴らすか切り替える。chop/scramble で
 * 細断されてもラベルは引き継がれるので、スライス後もどのドラムの欠片かが分かる。
 */
export function triggerBreak(ctx: AudioContext, destination: AudioNode, time: number, p: TriggerParams): void {
  const decaySec = mapDecay("break", p.decay);
  const velocity = p.velocity ?? 1;
  const cutoff = resolveCutoffHz("break", p);
  const resonance = mapResonance("break", p.resonance);
  const kind = pickBreakVoice(p.label);

  if (kind === "kick") {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    const pitchDecay = Math.max(0.015, decaySec * 0.5);
    osc.frequency.setValueAtTime(170, time);
    osc.frequency.exponentialRampToValueAtTime(45, time + pitchDecay);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = Math.min(cutoff, 1800);
    filter.Q.value = resonance;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(velocity, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

    osc.connect(filter);
    filter.connect(gain);
    connectWithPan(ctx, gain, destination, p.pan);
    osc.start(time);
    scheduleStop(osc, time + decaySec + 0.03);
    return;
  }

  if (kind === "snare") {
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.value = Math.max(1200, cutoff);
    noiseFilter.Q.value = resonance * 0.6 + 0.3;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(velocity, time);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

    const body = ctx.createOscillator();
    body.type = "triangle";
    body.frequency.value = 190;
    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(velocity * 0.6, time);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + decaySec * 0.6);

    const sum = ctx.createGain();
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(sum);
    body.connect(bodyGain);
    bodyGain.connect(sum);
    connectWithPan(ctx, sum, destination, p.pan);

    noise.start(time);
    body.start(time);
    scheduleStop(noise, time + decaySec + 0.03);
    scheduleStop(body, time + decaySec + 0.03);
    return;
  }

  // hat (既定)
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = Math.max(4000, cutoff);
  filter.Q.value = resonance;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(velocity * 0.8, time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + Math.min(decaySec, 0.12));

  noise.connect(filter);
  filter.connect(gain);
  connectWithPan(ctx, gain, destination, p.pan);
  noise.start(time);
  scheduleStop(noise, time + decaySec + 0.03);
}

type BreakVoice = "kick" | "snare" | "hat";

function pickBreakVoice(label: string | undefined): BreakVoice {
  const l = label ?? "";
  if (l.startsWith("k")) return "kick";
  if (l.startsWith("s")) return "snare";
  return "hat";
}

export type TriggerFn = (ctx: AudioContext, destination: AudioNode, time: number, p: TriggerParams) => void;

export const TRIGGERS: Record<PartKind, TriggerFn> = {
  kick: triggerKick,
  hat: triggerHat,
  bass: triggerBass,
  noise: triggerNoiseTexture,
  melody: triggerMelody,
  break: triggerBreak,
};

/** マスターリバーブ用のインパルスレスポンスを合成する (外部サンプル不使用)。 */
export function createReverbImpulse(ctx: AudioContext, durationSec = 2.5, decayPower = 2.5): AudioBuffer {
  const length = Math.ceil(ctx.sampleRate * durationSec);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decayPower);
    }
  }
  return impulse;
}
