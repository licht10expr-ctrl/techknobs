/**
 * 「疎なイントロ → 展開 → 密なクライマックス」を1つのノブ (0..1) で大まかに
 * 進めるビルドアップ・マクロ。副作用なしの純粋関数なのでヘッドレステスト可能。
 * 実際の適用 (各ストア値への書き込み) は Store.applyBuildMacro が行う。
 */
export interface BuildPreset {
  masterFilterCutoff: number;
  masterDelaySend: number;
  masterReverbSend: number;
  breakDensity: number;
  breakChop: number;
  breakScramble: number;
  breakEveryEnabled: boolean;
  melodyJux: boolean;
  melodySend: number;
  hatSend: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function computeBuildPreset(t: number): BuildPreset {
  const c = Math.max(0, Math.min(1, t));
  return {
    masterFilterCutoff: lerp(0.3, 0.95, c),
    masterDelaySend: lerp(0.15, 0.35, c),
    masterReverbSend: lerp(0.4, 0.15, c),
    breakDensity: lerp(0.6, 1.0, c),
    breakChop: Math.round(lerp(1, 24, c)),
    breakScramble: Math.round(lerp(0, 8, c)),
    breakEveryEnabled: c > 0.6,
    melodyJux: c > 0.7,
    melodySend: lerp(0.15, 0.35, c),
    hatSend: lerp(0.1, 0.3, c),
  };
}
