/**
 * 母音フォルマントの簡易近似テーブル (F1/F2 の2バンドパス合成)。
 * 実際の声道モデルではなく、Tidal の `# vowel "a e i o"` のような
 * 「それっぽい」質感を出すための軽量な近似。
 */
export type Vowel = "off" | "a" | "e" | "i" | "o";

export interface Formant {
  f1: number;
  f2: number;
}

const FORMANTS: Record<Exclude<Vowel, "off">, Formant> = {
  a: { f1: 800, f2: 1150 },
  e: { f1: 450, f2: 2200 },
  i: { f1: 280, f2: 2500 },
  o: { f1: 450, f2: 850 },
};

export function getFormant(vowel: Exclude<Vowel, "off">): Formant {
  return FORMANTS[vowel];
}

export const VOWEL_ORDER: Vowel[] = ["off", "a", "e", "i", "o"];

export const VOWEL_LABELS: Record<Vowel, string> = {
  off: "オフ",
  a: "あ (a)",
  e: "え (e)",
  i: "い (i)",
  o: "お (o)",
};
