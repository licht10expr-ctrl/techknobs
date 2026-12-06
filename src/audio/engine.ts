import { mapDelayTime, mapMasterCutoff, mapMasterResonance } from "./params";
import { LookaheadScheduler, type PartPatternSource, type ScheduledHit } from "./scheduler";
import { createReverbImpulse, TRIGGERS } from "./synth";
import type { PartId, Store } from "../state/store";

const LOOKAHEAD_SEC = 0.15;
const TICK_MS = 25;
const SMOOTH_TIME = 0.015;

interface PartNodes {
  output: GainNode;
  send: GainNode;
}

/**
 * AudioContext のグラフ構築、先読みスケジューラの駆動、ノブ変更の即時反映を担当する。
 *
 * グラフ構成:
 *   part.output (volume) --dry--------------------> masterFilter -> masterGain -> destination
 *                         --send(delay/reverbへ)--> fxBus -> delay系 ----> masterFilter
 *                                                          -> reverb系 --> masterFilter
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private partNodes: Partial<Record<PartId, PartNodes>> = {};
  private masterFilter: BiquadFilterNode | null = null;
  private masterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayWet: GainNode | null = null;
  private reverbWet: GainNode | null = null;
  private fxBus: GainNode | null = null;
  private scheduler: LookaheadScheduler<PartId> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private stepListeners = new Set<(hits: ScheduledHit<PartId>[]) => void>();

  constructor(private readonly store: Store) {}

  onStep(listener: (hits: ScheduledHit<PartId>[]) => void): () => void {
    this.stepListeners.add(listener);
    return () => this.stepListeners.delete(listener);
  }

  private ensureContext(): AudioContext {
    if (this.ctx) return this.ctx;

    const ctx = new AudioContext();
    this.ctx = ctx;

    const masterFilter = ctx.createBiquadFilter();
    masterFilter.type = "lowpass";
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.9;
    masterFilter.connect(masterGain);
    masterGain.connect(ctx.destination);

    const fxBus = ctx.createGain();
    fxBus.gain.value = 1;

    const delayNode = ctx.createDelay(1.0);
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.35;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = "lowpass";
    delayFilter.frequency.value = 3500;
    const delayWet = ctx.createGain();
    delayWet.gain.value = 0;

    fxBus.connect(delayNode);
    delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayFilter.connect(delayWet);
    delayWet.connect(masterFilter);

    const convolver = ctx.createConvolver();
    convolver.buffer = createReverbImpulse(ctx);
    convolver.normalize = true;
    const reverbWet = ctx.createGain();
    reverbWet.gain.value = 0;
    fxBus.connect(convolver);
    convolver.connect(reverbWet);
    reverbWet.connect(masterFilter);

    this.masterFilter = masterFilter;
    this.masterGain = masterGain;
    this.fxBus = fxBus;
    this.delayNode = delayNode;
    this.delayFeedback = delayFeedback;
    this.delayWet = delayWet;
    this.reverbWet = reverbWet;

    for (const id of this.store.state.partOrder) {
      const output = ctx.createGain();
      const send = ctx.createGain();
      output.connect(masterFilter);
      output.connect(send);
      send.connect(fxBus);
      this.partNodes[id] = { output, send };
    }

    this.scheduler = new LookaheadScheduler({
      lookahead: LOOKAHEAD_SEC,
      getBpm: () => this.store.state.master.bpm,
      getSwing: () => this.store.state.master.swing,
      getParts: () => this.getPartSources(),
      onSchedule: (hits) => this.handleScheduledHits(hits),
    });

    this.applyContinuousParams();
    return ctx;
  }

  private getPartSources(): PartPatternSource<PartId>[] {
    return this.store.state.partOrder.map((id) => {
      const part = this.store.state.parts[id];
      return { id, pattern: part.pattern, density: part.params.density };
    });
  }

  private handleScheduledHits(hits: ScheduledHit<PartId>[]): void {
    const ctx = this.ctx;
    if (!ctx) return;
    for (const hit of hits) {
      const nodes = this.partNodes[hit.partId];
      const trigger = TRIGGERS[hit.partId];
      const params = this.store.state.parts[hit.partId]?.params;
      if (!nodes || !trigger || !params) continue;
      trigger(ctx, nodes.output, hit.time, {
        cutoff: params.cutoff,
        resonance: params.resonance,
        decay: params.decay,
      });
    }
    for (const listener of this.stepListeners) listener(hits);
  }

  /** ノブの値を AudioParam に反映する。ループを止めずに即時反映するために毎回呼ぶ。 */
  applyContinuousParams(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const { master, parts, partOrder } = this.store.state;

    for (const id of partOrder) {
      const nodes = this.partNodes[id];
      if (!nodes) continue;
      const p = parts[id].params;
      nodes.output.gain.setTargetAtTime(p.volume, now, SMOOTH_TIME);
      nodes.send.gain.setTargetAtTime(p.send, now, SMOOTH_TIME);
    }

    if (this.masterFilter) {
      this.masterFilter.frequency.setTargetAtTime(mapMasterCutoff(master.filterCutoff), now, SMOOTH_TIME);
      this.masterFilter.Q.setTargetAtTime(mapMasterResonance(master.filterResonance), now, SMOOTH_TIME);
    }
    if (this.delayWet) this.delayWet.gain.setTargetAtTime(master.delaySend * 0.9, now, SMOOTH_TIME);
    if (this.reverbWet) this.reverbWet.gain.setTargetAtTime(master.reverbSend * 0.9, now, SMOOTH_TIME);
    if (this.delayNode) this.delayNode.delayTime.setTargetAtTime(mapDelayTime(master.bpm), now, SMOOTH_TIME);
  }

  async start(): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === "suspended") await ctx.resume();
    this.applyContinuousParams();
    this.scheduler!.start(ctx.currentTime + 0.05);
    this.store.setPlaying(true);
    if (this.timer === null) {
      this.timer = setInterval(() => this.scheduler?.tick(this.ctx!.currentTime), TICK_MS);
    }
  }

  stop(): void {
    this.scheduler?.stop();
    this.store.setPlaying(false);
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  get audioContext(): AudioContext | null {
    return this.ctx;
  }
}
