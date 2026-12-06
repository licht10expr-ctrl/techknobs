/**
 * スケール(音階)の定義と、度数(scale degree)から周波数への変換。
 *
 * 設計方針: 「スケール度数」という整数だけを使ってメロディを表現する。
 * 度数は任意の整数 (負数・スケール外の大きな数も含む) を受け付けるが、
 * 必ずスケール内の音名にマッピングされる (= 原理的に「間違った音」が出せない)。
 * オクターブ違いは度数をスケール長だけ足し引きするだけで表現できる。
 */

export type ScaleName =
  | "major"
  | "naturalMinor"
  | "dorian"
  | "phrygian"
  | "minorPentatonic"
  | "majorPentatonic"
  | "harmonicMinor";

/** 各スケールの、ルートからの半音間隔 (1オクターブ = 12半音)。 */
export const SCALE_INTERVALS: Record<ScaleName, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  naturalMinor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  minorPentatonic: [0, 3, 5, 7, 10],
  majorPentatonic: [0, 2, 4, 7, 9],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
};

export const SCALE_LABELS: Record<ScaleName, string> = {
  major: "メジャー",
  naturalMinor: "ナチュラルマイナー",
  dorian: "ドリアン",
  phrygian: "フリジアン",
  minorPentatonic: "マイナーペンタトニック",
  majorPentatonic: "メジャーペンタトニック",
  harmonicMinor: "ハーモニックマイナー",
};

export const SCALE_ORDER: ScaleName[] = [
  "major",
  "naturalMinor",
  "dorian",
  "phrygian",
  "minorPentatonic",
  "majorPentatonic",
  "harmonicMinor",
];

export const ROOT_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export interface KeyConfig {
  /** 0=C, 1=C#, ... 11=B */
  root: number;
  scale: ScaleName;
  /** メロディパートの基準オクターブ (MIDI でいう C4 = 60 のときオクターブ4に相当)。 */
  octave: number;
}

/**
 * スケール度数 (0 = ルート, 1 = スケール内の次の音, ... 負数やスケール長を超える値もOK)
 * を MIDI ノート番号に変換する。これが「スケールスナップ」の実体: どんな整数を
 * 入れても、必ずそのキー/スケールに含まれる音名に変換される。
 */
export function degreeToMidi(key: KeyConfig, degree: number): number {
  const intervals = SCALE_INTERVALS[key.scale];
  const len = intervals.length;
  const octaveOffset = Math.floor(degree / len);
  const indexInScale = ((degree % len) + len) % len;
  const baseMidi = 12 * (key.octave + 1) + key.root; // octave 4, root C -> MIDI 60
  return baseMidi + intervals[indexInScale] + octaveOffset * 12;
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** 度数を直接周波数に変換するショートカット。 */
export function degreeToFreq(key: KeyConfig, degree: number): number {
  return midiToFreq(degreeToMidi(key, degree));
}

/**
 * ベースパート用: 現在のキーのルート音を、指定したオクターブだけ下げた周波数で返す。
 * スケール種別に関わらずルート(度数0)は共通なので、ベースは常にキーのルートに追従する。
 */
export function bassRootFreq(key: KeyConfig, octavesBelow = 2): number {
  return degreeToFreq(key, 0 - SCALE_INTERVALS[key.scale].length * octavesBelow);
}

/** 現在のスケールの1オクターブ分の度数の長さ (アルペジオのオクターブ幅計算などに使う)。 */
export function scaleLength(scale: ScaleName): number {
  return SCALE_INTERVALS[scale].length;
}
