import { lfoRangeHz, mapDelayTime, mapMasterCutoff, mapMasterResonance, mapReverbSize } from "./params";
import { LookaheadScheduler, type PartPatternSource, type ScheduledHit } from "./scheduler";
import { createReverbImpulse, TRIGGERS, type TriggerParams } from "./synth";
import { WakeLockController } from "./wakeLock";
import { expandArpeggio } from "../music/arpeggiator";
import { bassRootFreq, degreeToMidi, midiToFreq } from "../music/scale";
import type { PartId, Store } from "../state/store";

const LOOKAHEAD_SEC = 0.15;
const TICK_MS = 25;
const SMOOTH_TIME = 0.015;
/** ライブ演奏のノート/パターン編集反映の最小レイテンシ (AudioParam/音源生成の猶予)。 */
const LIVE_NOTE_LATENCY_SEC = 0.02;
/** reverbSize ノブの変化がこの量未満ならインパルスを再生成しない (ドラッグ中の無駄な再計算を防ぐ)。 */
const REVERB_SIZE_EPSILON = 0.02;

interface PartNodes {
  output: GainNode;
  send: GainNode;
}

type SinkSupportingContext = AudioContext & { setSinkId?: (id: string) => Promise<void> };

/**
 * AudioContext のグラフ構築、先読みスケジューラの駆動、ノブ変更の即時反映、
 * ライブ演奏 (鍵盤/PCキーボード) の発音を担当する。
 *
 * グラフ構成:
 *   part.output (volume, mute/solo込み) --dry--------> masterFilter -> masterGain -> limiter -> destination
 *                                        --send-------> fxBus -> delay系 ----> masterFilter
 *                                                             -> reverb系 --> masterFilter
 * limiter は常時オンのコンプレッサーで、スピーカーを保護する安全弁として機能する。
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private partNodes: Partial<Record<PartId, PartNodes>> = {};
  private masterFilter: BiquadFilterNode | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayWet: GainNode | null = null;
  private reverbWet: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private fxBus: GainNode | null = null;
  private scheduler: LookaheadScheduler<PartId> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private stepListeners = new Set<(hits: ScheduledHit<PartId>[]) => void>();
  private wakeLock = new WakeLockController();
  private lastAppliedReverbSize: number | null = null;
  /** scheduler.start() に渡した絶対時刻。ライブ入力のクオンタイズ・LFOの位相基準になる。 */
  private cycleAnchorTime: number | null = null;

  constructor(private readonly store: Store) {}

  onStep(listener: (hits: ScheduledHit<PartId>[]) => void): () => void {
    this.stepListeners.add(listener);
    return () => this.stepListeners.delete(listener);
  }

  private ensureContext(): AudioContext {
    if (this.ctx) return this.ctx;

    const ctx = new AudioContext({ latencyHint: "interactive" });
    this.ctx = ctx;

    const masterFilter = ctx.createBiquadFilter();
    masterFilter.type = "lowpass";
    const masterGain = ctx.createGain();
    masterGain.gain.value = this.store.state.master.masterVolume;

    // スピーカー保護用の常時オンリミッター。ユーザーがノブを振り切っても耳とスピーカーを守る。
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.25;

    masterFilter.connect(masterGain);
    masterGain.connect(limiter);
    limiter.connect(ctx.destination);

    const fxBus = ctx.createGain();
    fxBus.gain.value = 1;

    // 1/3 サイクルのディレイ (低BPM時は1秒を超えうる) にも対応できるよう余裕を持った上限にする。
    const delayNode = ctx.createDelay(4.0);
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = this.store.state.master.delayFeedback;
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
    convolver.buffer = createReverbImpulse(ctx, mapReverbSize(this.store.state.master.reverbSize));
    convolver.normalize = true;
    this.lastAppliedReverbSize = this.store.state.master.reverbSize;
    const reverbWet = ctx.createGain();
    reverbWet.gain.value = 0;
    fxBus.connect(convolver);
    convolver.connect(reverbWet);
    reverbWet.connect(masterFilter);

    this.masterFilter = masterFilter;
    this.masterGain = masterGain;
    this.limiter = limiter;
    this.fxBus = fxBus;
    this.delayNode = delayNode;
    this.delayFeedback = delayFeedback;
    this.delayWet = delayWet;
    this.convolver = convolver;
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
      return { id, pattern: part.pattern, density: part.params.density, transform: part.transform };
    });
  }

  /** cutoff の sine LFO が有効なら、そのヒット時刻における瞬時カットオフ値 (Hz) を返す。 */
  private computeCutoffOverrideHz(partId: PartId, hitTime: number): number | undefined {
    const lfo = this.store.state.parts[partId].cutoffLfo;
    if (!lfo.enabled || this.cycleAnchorTime === null) return undefined;
    const bpm = Math.max(1, this.store.state.master.bpm);
    const cycleDuration = (60 / bpm) * 4;
    const elapsedCycles = (hitTime - this.cycleAnchorTime) / cycleDuration;
    const [low, high] = lfoRangeHz(lfo.width);
    const phase = Math.sin(2 * Math.PI * lfo.rateCycles * elapsedCycles);
    return low + (high - low) * (0.5 + 0.5 * phase);
  }

  private handleScheduledHits(hits: ScheduledHit<PartId>[]): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const key = this.store.state.key;

    for (const hit of hits) {
      const nodes = this.partNodes[hit.partId];
      const trigger = TRIGGERS[hit.partId];
      const partState = this.store.state.parts[hit.partId];
      if (!nodes || !trigger || !partState) continue;
      const { cutoff, resonance, decay } = partState.params;
      const base: TriggerParams = {
        cutoff,
        resonance,
        decay,
        pan: hit.pan,
        label: hit.label,
        cutoffHzOverride: this.computeCutoffOverrideHz(hit.partId, hit.time),
      };

      if (hit.partId === "bass") {
        trigger(ctx, nodes.output, hit.time, { ...base, frequency: bassRootFreq(key, 2) });
        continue;
      }

      if (hit.partId === "melody") {
        const degree = parseInt(hit.label, 10);
        // パース不能なラベルは安全側に倒して無音にする (間違った音を鳴らさない)。
        if (Number.isNaN(degree)) continue;
        const baseMidi = degreeToMidi(key, degree);
        const arp = partState.arp;

        if (arp?.enabled) {
          const notes = expandArpeggio({
            startTime: hit.time,
            duration: hit.durationSec,
            rate: arp.rate,
            mode: arp.mode,
            range: arp.octaveRange,
          });
          for (const note of notes) {
            trigger(ctx, nodes.output, note.time, {
              ...base,
              vowel: partState.vowel,
              frequency: midiToFreq(baseMidi + 12 * note.octaveOffset),
            });
          }
        } else {
          trigger(ctx, nodes.output, hit.time, {
            ...base,
            vowel: partState.vowel,
            frequency: midiToFreq(baseMidi),
          });
        }
        continue;
      }

      trigger(ctx, nodes.output, hit.time, base);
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
      const audible = this.store.isPartAudible(id);
      nodes.output.gain.setTargetAtTime(audible ? p.volume : 0, now, SMOOTH_TIME);
      nodes.send.gain.setTargetAtTime(audible ? p.send : 0, now, SMOOTH_TIME);
    }

    if (this.masterFilter) {
      this.masterFilter.frequency.setTargetAtTime(mapMasterCutoff(master.filterCutoff), now, SMOOTH_TIME);
      this.masterFilter.Q.setTargetAtTime(mapMasterResonance(master.filterResonance), now, SMOOTH_TIME);
    }
    if (this.masterGain) this.masterGain.gain.setTargetAtTime(master.masterVolume, now, SMOOTH_TIME);
    if (this.delayWet) this.delayWet.gain.setTargetAtTime(master.delaySend * 0.9, now, SMOOTH_TIME);
    if (this.reverbWet) this.reverbWet.gain.setTargetAtTime(master.reverbSend * 0.9, now, SMOOTH_TIME);
    if (this.delayFeedback) this.delayFeedback.gain.setTargetAtTime(master.delayFeedback * 0.9, now, SMOOTH_TIME);
    if (this.delayNode) {
      this.delayNode.delayTime.setTargetAtTime(mapDelayTime(master.bpm, master.delayTimeMode), now, SMOOTH_TIME);
    }

    // リバーブの room/size はインパルス全体を作り直す必要があるため、変化がある程度まとまった
    // ときだけ再生成する (ノブをドラッグするたびに毎回作り直すのは無駄なため)。
    if (
      this.convolver &&
      (this.lastAppliedReverbSize === null ||
        Math.abs(this.lastAppliedReverbSize - master.reverbSize) > REVERB_SIZE_EPSILON)
    ) {
      this.convolver.buffer = createReverbImpulse(ctx, mapReverbSize(master.reverbSize));
      this.lastAppliedReverbSize = master.reverbSize;
    }
  }

  async start(): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === "suspended") await ctx.resume();
    this.applyContinuousParams();
    const anchor = ctx.currentTime + 0.05;
    this.cycleAnchorTime = anchor;
    this.scheduler!.start(anchor);
    this.store.setPlaying(true);
    if (this.timer === null) {
      this.timer = setInterval(() => this.scheduler?.tick(this.ctx!.currentTime), TICK_MS);
    }
    void this.wakeLock.acquire();
  }

  stop(): void {
    this.scheduler?.stop();
    this.store.setPlaying(false);
    this.cycleAnchorTime = null;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    void this.wakeLock.release();
  }

  /**
   * タブ/アプリが再び前面に来たときに呼ぶ。バックグラウンドで AudioContext が
   * サスペンドされていたら再開し、Wake Lock もブラウザ側で自動解除されるため再取得する。
   */
  handleVisibilityChange(): void {
    if (document.visibilityState !== "visible") return;
    if (this.ctx?.state === "suspended" && this.store.state.playing) {
      void this.ctx.resume();
    }
    if (this.store.state.playing) {
      void this.wakeLock.acquire();
    }
  }

  /** 次の16分音符の頭に量子化した絶対時刻を返す (再生中かつクオンタイズONのときのみ)。 */
  private quantizeTime(time: number): number {
    if (!this.store.state.live.quantize || !this.store.state.playing || this.cycleAnchorTime === null) {
      return time;
    }
    const bpm = Math.max(1, this.store.state.master.bpm);
    const sixteenth = 60 / bpm / 4;
    const elapsed = time - this.cycleAnchorTime;
    const steps = Math.ceil(elapsed / sixteenth - 1e-9);
    return this.cycleAnchorTime + steps * sixteenth;
  }

  /**
   * ライブ鍵盤/PCキーボードからのその場演奏。スケール度数を直接受け取るので、
   * どんな整数を渡しても必ずスケール内の音が鳴る。
   */
  async playLiveNote(degree: number, octaveShiftOverride?: number): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === "suspended") await ctx.resume();

    const nodes = this.partNodes.melody;
    const partState = this.store.state.parts.melody;
    if (!nodes || !partState) return;

    const octaveShift = octaveShiftOverride ?? this.store.state.live.octaveShift;
    const baseMidi = degreeToMidi(this.store.state.key, degree) + 12 * octaveShift;
    const freq = midiToFreq(baseMidi);
    const time = this.quantizeTime(ctx.currentTime + LIVE_NOTE_LATENCY_SEC);

    TRIGGERS.melody(ctx, nodes.output, time, {
      cutoff: partState.params.cutoff,
      resonance: partState.params.resonance,
      decay: partState.params.decay,
      vowel: partState.vowel,
      frequency: freq,
    });
  }

  /** setSinkId (出力デバイス切り替え) にブラウザが対応しているか。 */
  supportsOutputDeviceSelection(): boolean {
    return typeof AudioContext !== "undefined" && "setSinkId" in AudioContext.prototype;
  }

  async listOutputDevices(): Promise<MediaDeviceInfo[]> {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((d) => d.kind === "audiooutput");
  }

  async setOutputDevice(deviceId: string | null): Promise<void> {
    const ctx = this.ctx as SinkSupportingContext | null;
    if (ctx && typeof ctx.setSinkId === "function") {
      await ctx.setSinkId(deviceId ?? "default");
    }
    this.store.setOutputDeviceId(deviceId);
  }

  get audioContext(): AudioContext | null {
    return this.ctx;
  }
}
