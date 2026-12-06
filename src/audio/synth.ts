import { mapCutoff, mapDecay, mapResonance, type PartKind } from "./params";

/** 1ヒット分のトリガーに渡すパラメータ (ノブ位置 0..1)。 */
export interface TriggerParams {
  cutoff: number;
  resonance: number;
  decay: number;
  /** アクセント等、将来の拡張用に 0..1 の強さを渡せるようにしておく。 */
  velocity?: number;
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
  filter.frequency.value = mapCutoff("kick", p.cutoff);
  filter.Q.value = mapResonance("kick", p.resonance);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(velocity, time + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(destination);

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
  filter.frequency.value = mapCutoff("hat", p.cutoff);
  filter.Q.value = mapResonance("hat", p.resonance);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(velocity, time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decaySec);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(destination);

  source.start(time);
  scheduleStop(source, time + decaySec + 0.05);
}

/** ベース/アシッドシンス: ソー波+フィルターエンベロープでスクイーズ感を出す。 */
export function triggerBass(ctx: AudioContext, destination: AudioNode, time: number, p: TriggerParams): void {
  const decaySec = mapDecay("bass", p.decay);
  const velocity = p.velocity ?? 1;
  const baseCutoff = mapCutoff("bass", p.cutoff);

  const osc = ctx.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.value = 55; // A1 固定ノート (シンプルなワンノートアシッドライン)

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
  gain.connect(destination);

  osc.start(time);
  scheduleStop(osc, time + decaySec + 0.05);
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
  const baseCutoff = mapCutoff("noise", p.cutoff);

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
  gain.connect(destination);

  source.start(time);
  scheduleStop(source, time + decaySec + 0.1);
}

export type TriggerFn = (ctx: AudioContext, destination: AudioNode, time: number, p: TriggerParams) => void;

export const TRIGGERS: Record<PartKind, TriggerFn> = {
  kick: triggerKick,
  hat: triggerHat,
  bass: triggerBass,
  noise: triggerNoiseTexture,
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
