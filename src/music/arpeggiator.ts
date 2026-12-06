/**
 * アルペジエーター: 1つのヒット(スロット)をさらに `rate` 個の粒に分割し、
 * オクターブオフセットを決まった順序で割り当てる。音名自体はスケール度数+
 * オクターブ(12半音)でしか動かさないので、どの順序パターンでも必ずスケール内の音になる。
 */
export type ArpMode = "up" | "down" | "updown" | "random";

/**
 * count 個のオクターブオフセット (0..range-1) を mode の順序で生成する。
 * 副作用なし・時刻やタイマーに依存しない純粋関数なのでヘッドレステスト可能。
 */
export function arpOctaveSequence(
  mode: ArpMode,
  range: number,
  count: number,
  random: () => number = Math.random,
): number[] {
  const safeRange = Math.max(1, Math.floor(range));
  const result: number[] = [];

  for (let i = 0; i < count; i++) {
    switch (mode) {
      case "up":
        result.push(i % safeRange);
        break;
      case "down":
        result.push(safeRange - 1 - (i % safeRange));
        break;
      case "updown": {
        const period = Math.max(1, 2 * (safeRange - 1));
        const pos = i % period;
        result.push(pos < safeRange ? pos : period - pos);
        break;
      }
      case "random":
        result.push(Math.min(safeRange - 1, Math.floor(random() * safeRange)));
        break;
    }
  }
  return result;
}

export interface ArpNote {
  /** AudioContext.currentTime 系の絶対時刻 (秒)。 */
  time: number;
  /** 12半音単位のオクターブオフセット (0 = 元の度数のまま)。 */
  octaveOffset: number;
}

export interface ExpandArpeggioParams {
  startTime: number;
  /** このヒットが占める長さ (秒)。 */
  duration: number;
  /** 1ヒットあたりの粒の数。 */
  rate: number;
  mode: ArpMode;
  /** オクターブの幅 (1 なら元のオクターブのみ)。 */
  range: number;
  random?: () => number;
}

/** 1ヒット分の区間を、アルペジオの粒 (絶対時刻+オクターブオフセット) に展開する。 */
export function expandArpeggio(params: ExpandArpeggioParams): ArpNote[] {
  const rate = Math.max(1, Math.round(params.rate));
  const step = params.duration / rate;
  const offsets = arpOctaveSequence(params.mode, params.range, rate, params.random);
  return offsets.map((octaveOffset, i) => ({
    time: params.startTime + i * step,
    octaveOffset,
  }));
}
