/**
 * Tidal 風の "変換" (every / fast / rev / chop / scramble / degradeBy / irand)。
 * すべて `FlatHit[]` (サイクル内 0..1 の分数座標) を受け取り `FlatHit[]` を返す
 * 純粋関数なので、実際の AudioContext なしでヘッドレステストできる。
 *
 * パイプラインの適用順序 (scheduler.ts から呼ばれる想定):
 *   flattenPattern → chop → every(fast2/rev/chop16) → scramble → irand
 * (density/degradeBy は既存の "密度" ノブが同じ役割を果たしているため、
 *  スケジューラ側の density フィルタは変更しない。ここにある degradeBy は
 *  ミニ記法の `degrade` ディレクティブや将来の用途向けに独立してテストできる
 *  ユーティリティとして提供する。)
 */
import type { FlatHit } from "./pattern";

export type EveryTransformName = "fast2" | "rev" | "chop16";

export interface TransformConfig {
  /** 1 = 無効。2以上でそのぶん細かくスライスする (chop N)。 */
  chop: number;
  /** 0/1 = 無効。2以上でそのスライス数でランダムに入れ替える。 */
  scramble: number;
  everyEnabled: boolean;
  /** 1以上。何サイクルごとに everyTransform を適用するか (every N)。 */
  everyN: number;
  everyTransform: EveryTransformName;
  /** ステレオ拡張: ON で左=原形、右=reverse を同時に鳴らす (jux rev)。 */
  jux: boolean;
  /** メロディパート専用: ON だと度数をパターンの代わりに毎回ランダム選択する (irand)。 */
  irandEnabled: boolean;
  irandRange: number;
}

export function defaultTransformConfig(): TransformConfig {
  return {
    chop: 1,
    scramble: 0,
    everyEnabled: false,
    everyN: 4,
    everyTransform: "fast2",
    jux: false,
    irandEnabled: false,
    irandRange: 8,
  };
}

/** fast N: 1サイクル分のパターンを N 回分圧縮して繰り返す。 */
export function fast(hits: FlatHit[], factor: number): FlatHit[] {
  const f = Math.max(1, Math.round(factor));
  if (f <= 1) return hits;
  const out: FlatHit[] = [];
  for (let i = 0; i < f; i++) {
    for (const h of hits) {
      out.push({ start: (h.start + i) / f, duration: h.duration / f, label: h.label });
    }
  }
  return out;
}

/** rev: サイクル内で時間を反転する (0.5 を軸に鏡写し)。 */
export function reverse(hits: FlatHit[]): FlatHit[] {
  return hits.map((h) => ({ start: 1 - h.start - h.duration, duration: h.duration, label: h.label }));
}

/** chop N: 各ヒットを元の区間内で N 等分の連打に分割する (ラベルは引き継ぐ)。 */
export function chop(hits: FlatHit[], n: number): FlatHit[] {
  const count = Math.max(1, Math.round(n));
  if (count <= 1) return hits;
  const out: FlatHit[] = [];
  for (const h of hits) {
    const slice = h.duration / count;
    for (let i = 0; i < count; i++) {
      out.push({ start: h.start + i * slice, duration: slice, label: h.label });
    }
  }
  return out;
}

/**
 * scramble N: サイクルを N 等分の窓に分け、出力側の各窓に元のどこかの窓の
 * 内容をランダムに (重複可で) 転写する。元の各ヒットが属する窓ごとにグループ化し、
 * 窓単位でまるごと入れ替えるので、窓内の相対タイミングは保たれる。
 */
export function scramble(hits: FlatHit[], slices: number, random: () => number = Math.random): FlatHit[] {
  const n = Math.max(1, Math.round(slices));
  if (n <= 1) return hits;
  const windowSize = 1 / n;
  const bySource: FlatHit[][] = Array.from({ length: n }, () => []);
  for (const h of hits) {
    const idx = Math.min(n - 1, Math.max(0, Math.floor(h.start / windowSize + 1e-9)));
    bySource[idx].push(h);
  }
  const out: FlatHit[] = [];
  for (let destIdx = 0; destIdx < n; destIdx++) {
    const srcIdx = Math.min(n - 1, Math.floor(random() * n));
    const shift = (destIdx - srcIdx) * windowSize;
    for (const h of bySource[srcIdx]) {
      out.push({ start: h.start + shift, duration: h.duration, label: h.label });
    }
  }
  return out;
}

/** degradeBy p: 確率 p (0..1) でヒットを間引く (p が大きいほどたくさん消える)。 */
export function degradeBy(hits: FlatHit[], amount: number, random: () => number = Math.random): FlatHit[] {
  if (amount <= 0) return hits;
  if (amount >= 1) return [];
  return hits.filter(() => random() >= amount);
}

/** irand N: 各ヒットのラベルを 0..N-1 のランダムな整数 (度数) に置き換える。 */
export function irand(hits: FlatHit[], range: number, random: () => number = Math.random): FlatHit[] {
  const n = Math.max(1, Math.round(range));
  return hits.map((h) => ({ ...h, label: String(Math.min(n - 1, Math.floor(random() * n))) }));
}

/** every N (transform): 現在のサイクル番号が N の倍数のときだけ transform を適用する。 */
export function applyEvery(
  hits: FlatHit[],
  cycle: number,
  everyN: number,
  transformName: EveryTransformName,
  random: () => number = Math.random,
): FlatHit[] {
  const n = Math.max(1, Math.round(everyN));
  if (((cycle % n) + n) % n !== 0) return hits;
  switch (transformName) {
    case "fast2":
      return fast(hits, 2);
    case "rev":
      return reverse(hits);
    case "chop16":
      return chop(hits, 16);
  }
}

/**
 * scheduler.ts から呼ばれる、変換一式: chop → every(fast2/rev/chop16) → scramble → irand。
 * irand は度数ラベルの再抽選なので、リズム面の変形がすべて終わったあとに最後に適用する。
 */
export function applyTransforms(
  hits: FlatHit[],
  cycle: number,
  config: Pick<TransformConfig, "chop" | "scramble" | "everyEnabled" | "everyN" | "everyTransform"> &
    Partial<Pick<TransformConfig, "irandEnabled" | "irandRange">>,
  random: () => number = Math.random,
): FlatHit[] {
  let out = chop(hits, config.chop);
  if (config.everyEnabled) {
    out = applyEvery(out, cycle, config.everyN, config.everyTransform, random);
  }
  out = scramble(out, config.scramble, random);
  if (config.irandEnabled) {
    out = irand(out, config.irandRange ?? 8, random);
  }
  return out;
}

// --- ミニ記法での変換ディレクティブ (パターン欄の2行目) ---
//
// 例: "every 4 fast2 chop 16 scramble 8 jux irand 8 degrade 0.2"
// スペース区切りのフラットなキーワード列で、順序は問わない。

export interface TransformDirectives {
  chop?: number;
  scramble?: number;
  everyEnabled?: boolean;
  everyN?: number;
  everyTransform?: EveryTransformName;
  jux?: boolean;
  irandEnabled?: boolean;
  irandRange?: number;
  /** 0..1。density ノブに変換して適用する (density = 1 - degrade)。 */
  degrade?: number;
}

const EVERY_TRANSFORM_NAMES = new Set<EveryTransformName>(["fast2", "rev", "chop16"]);

/** ディレクティブ文字列をパースする。認識できないトークンがあれば null を返す。 */
export function parseTransformDirectives(line: string): TransformDirectives | null {
  const tokens = line.trim().split(/\s+/).filter((t) => t.length > 0);
  const result: TransformDirectives = {};
  let i = 0;

  while (i < tokens.length) {
    const tok = tokens[i];
    if (tok === "every") {
      const n = Number(tokens[i + 1]);
      if (!Number.isFinite(n) || n < 1) return null;
      result.everyEnabled = true;
      result.everyN = Math.round(n);
      i += 2;
    } else if (EVERY_TRANSFORM_NAMES.has(tok as EveryTransformName)) {
      result.everyTransform = tok as EveryTransformName;
      i += 1;
    } else if (tok === "chop") {
      const n = Number(tokens[i + 1]);
      if (!Number.isFinite(n) || n < 1) return null;
      result.chop = Math.round(n);
      i += 2;
    } else if (tok === "scramble") {
      const n = Number(tokens[i + 1]);
      if (!Number.isFinite(n) || n < 0) return null;
      result.scramble = Math.round(n);
      i += 2;
    } else if (tok === "jux") {
      result.jux = true;
      i += 1;
    } else if (tok === "irand") {
      const n = Number(tokens[i + 1]);
      if (!Number.isFinite(n) || n < 1) return null;
      result.irandEnabled = true;
      result.irandRange = Math.round(n);
      i += 2;
    } else if (tok === "degrade") {
      const n = Number(tokens[i + 1]);
      if (!Number.isFinite(n) || n < 0 || n > 1) return null;
      result.degrade = n;
      i += 2;
    } else {
      return null;
    }
  }

  return result;
}

/** 現在の TransformConfig を、知っている範囲でディレクティブ文字列に戻す (表示同期用)。 */
export function stringifyTransformDirectives(config: TransformConfig): string {
  const parts: string[] = [];
  if (config.chop > 1) parts.push("chop", String(config.chop));
  if (config.everyEnabled) parts.push("every", String(config.everyN), config.everyTransform);
  if (config.scramble > 1) parts.push("scramble", String(config.scramble));
  if (config.jux) parts.push("jux");
  if (config.irandEnabled) parts.push("irand", String(config.irandRange));
  return parts.join(" ");
}
