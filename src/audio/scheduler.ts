import { type Pattern, flattenPattern, type FlatHit, topLevelStepCount } from "../pattern/pattern";
import { applyTransforms, reverse, type TransformConfig } from "../pattern/transform";

/** スケジューラが読む、1パート分のライブ状態。 */
export interface PartPatternSource<TId extends string = string> {
  id: TId;
  pattern: Pattern;
  /** 0..1。1未満だとヒットごとに抽選でスキップされる ("密度/確率" つまみ)。 */
  density: number;
  /** 指定があれば chop/every/scramble を適用する (省略時は既存の挙動のまま)。 */
  transform?: TransformConfig;
}

export interface ScheduledHit<TId extends string = string> {
  partId: TId;
  /** AudioContext.currentTime 系の絶対時刻 (秒)。 */
  time: number;
  label: string;
  cycle: number;
  /** パターン中のトップレベルステップ番号 (ステップパッドのハイライト用)。 */
  stepIndex: number;
  stepCount: number;
  /** このヒットが占める長さ (秒)。アルペジオ展開など発音時間に依存する処理に使う。 */
  durationSec: number;
  /** -1(左)..1(右)。jux (ステレオ拡張) が有効なパートのみ -1/1 になる。 */
  pan: number;
}

export interface ScheduleCycleParams<TId extends string = string> {
  parts: PartPatternSource<TId>[];
  cycleStart: number;
  cycleDuration: number;
  /** 0..0.5 程度。奇数番目のステップを遅らせてグルーヴを作る。 */
  swing: number;
  cycleIndex: number;
  random?: () => number;
}

/** 1サイクル分のヒットを絶対時刻付きで計算する純粋関数。副作用なし＝ヘッドレステスト可能。 */
export function scheduleCycle<TId extends string = string>(
  params: ScheduleCycleParams<TId>,
): ScheduledHit<TId>[] {
  const { parts, cycleStart, cycleDuration, swing, cycleIndex, random = Math.random } = params;
  const hits: ScheduledHit<TId>[] = [];

  const pushHitsForPan = (
    flat: FlatHit[],
    part: PartPatternSource<TId>,
    stepCount: number,
    stepDuration: number,
    pan: number,
  ): void => {
    for (const hit of flat) {
      if (part.density < 1 && random() > part.density) continue;

      const stepIndex = Math.min(stepCount - 1, Math.floor(hit.start * stepCount + 1e-9));
      let time = cycleStart + hit.start * cycleDuration;
      if (swing > 0 && stepIndex % 2 === 1) {
        time += swing * stepDuration;
      }

      hits.push({
        partId: part.id,
        time,
        label: hit.label,
        cycle: cycleIndex,
        stepIndex,
        stepCount,
        durationSec: hit.duration * cycleDuration,
        pan,
      });
    }
  };

  for (const part of parts) {
    const stepCount = Math.max(1, topLevelStepCount(part.pattern));
    const stepDuration = cycleDuration / stepCount;
    let flat = flattenPattern(part.pattern, cycleIndex);

    if (part.transform) {
      flat = applyTransforms(flat, cycleIndex, part.transform, random);
    }

    if (part.transform?.jux) {
      pushHitsForPan(flat, part, stepCount, stepDuration, -1);
      pushHitsForPan(reverse(flat), part, stepCount, stepDuration, 1);
    } else {
      pushHitsForPan(flat, part, stepCount, stepDuration, 0);
    }
  }

  hits.sort((a, b) => a.time - b.time);
  return hits;
}

export interface LookaheadSchedulerOptions<TId extends string = string> {
  /** 先読みする秒数。この範囲に入ったサイクルのヒットを一度に確定する。 */
  lookahead: number;
  getBpm: () => number;
  getSwing: () => number;
  getParts: () => PartPatternSource<TId>[];
  onSchedule: (hits: ScheduledHit<TId>[]) => void;
  random?: () => number;
}

/**
 * "A Tale of Two Clocks" 方式の先読みスケジューラ。
 * tick(currentTime) を定期的に呼び出すと、現在時刻から lookahead 秒先までに
 * 開始するサイクルのヒットを確定して onSchedule に渡す。ヒット自体の発音時刻は
 * AudioContext の絶対時刻なので、tick の呼び出しタイミングがブレても
 * (setInterval のジッタ等) 実際の音のタイミングはズレない。
 */
export class LookaheadScheduler<TId extends string = string> {
  private nextCycleStart: number | null = null;
  private cycleIndex = 0;
  private running = false;

  constructor(private readonly options: LookaheadSchedulerOptions<TId>) {}

  start(currentTime: number): void {
    this.running = true;
    this.nextCycleStart = currentTime;
    this.cycleIndex = 0;
  }

  stop(): void {
    this.running = false;
    this.nextCycleStart = null;
  }

  get isRunning(): boolean {
    return this.running;
  }

  /** 現在時刻を渡して、先読み範囲に入った分のサイクルをすべて確定する。 */
  tick(currentTime: number): void {
    if (!this.running || this.nextCycleStart === null) return;

    const horizon = currentTime + this.options.lookahead;
    // ごく小さな bpm でもループしないよう安全弁を設ける。
    let guard = 0;
    while (this.nextCycleStart < horizon && guard < 64) {
      guard += 1;
      const bpm = Math.max(1, this.options.getBpm());
      const secondsPerBeat = 60 / bpm;
      const cycleDuration = secondsPerBeat * 4; // 1サイクル = 4拍(1小節)

      const hits = scheduleCycle({
        parts: this.options.getParts(),
        cycleStart: this.nextCycleStart,
        cycleDuration,
        swing: this.options.getSwing(),
        cycleIndex: this.cycleIndex,
        random: this.options.random,
      });

      if (hits.length > 0) this.options.onSchedule(hits);

      this.nextCycleStart += cycleDuration;
      this.cycleIndex += 1;
    }
  }
}
