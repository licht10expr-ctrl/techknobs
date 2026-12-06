import { type PartKind } from "../audio/params";
import { parsePattern, tryParsePattern, type Pattern } from "../pattern/pattern";

export type PartId = PartKind;

export interface PartParams {
  /** 0..1 */
  volume: number;
  /** 0..1 (ローパス/ハイパス/バンドパスのカットオフ) */
  cutoff: number;
  /** 0..1 (レゾナンス/Q) */
  resonance: number;
  /** 0..1 (ディケイ/長さ) */
  decay: number;
  /** 0..1 (ヒットが実際に発音される確率 = パターン密度) */
  density: number;
  /** 0..1 (ディレイ/リバーブへの送り量) */
  send: number;
}

export interface PartState {
  id: PartId;
  name: string;
  patternText: string;
  pattern: Pattern;
  params: PartParams;
}

export interface MasterParams {
  bpm: number;
  /** 0..0.5 */
  swing: number;
  /** 0..1 */
  filterCutoff: number;
  /** 0..1 */
  filterResonance: number;
  /** 0..1 */
  delaySend: number;
  /** 0..1 */
  reverbSend: number;
}

export interface AppState {
  playing: boolean;
  master: MasterParams;
  parts: Record<PartId, PartState>;
  partOrder: PartId[];
}

const PART_DEFS: { id: PartId; name: string; patternText: string; params: PartParams }[] = [
  {
    id: "kick",
    name: "キック",
    patternText: "bd*4",
    params: { volume: 0.9, cutoff: 0.6, resonance: 0.2, decay: 0.45, density: 1, send: 0 },
  },
  {
    id: "hat",
    name: "ハット/ノイズ",
    patternText: "~ hh ~ hh ~ hh ~ hh",
    params: { volume: 0.55, cutoff: 0.6, resonance: 0.2, decay: 0.25, density: 1, send: 0.15 },
  },
  {
    id: "bass",
    name: "アシッドベース",
    patternText: "[x ~ x x] ~ x ~ x ~",
    params: { volume: 0.7, cutoff: 0.35, resonance: 0.55, decay: 0.3, density: 1, send: 0.1 },
  },
  {
    id: "noise",
    name: "ノイズテクスチャ",
    patternText: "x ~ ~ ~ x ~ ~ ~",
    params: { volume: 0.35, cutoff: 0.4, resonance: 0.3, decay: 0.6, density: 0.8, send: 0.35 },
  },
];

export function createDefaultState(): AppState {
  const parts = {} as Record<PartId, PartState>;
  for (const def of PART_DEFS) {
    parts[def.id] = {
      id: def.id,
      name: def.name,
      patternText: def.patternText,
      pattern: parsePattern(def.patternText),
      params: { ...def.params },
    };
  }
  return {
    playing: false,
    master: {
      bpm: 128,
      swing: 0.08,
      filterCutoff: 0.85,
      filterResonance: 0.15,
      delaySend: 0.25,
      reverbSend: 0.2,
    },
    parts,
    partOrder: PART_DEFS.map((d) => d.id),
  };
}

type Listener = () => void;

/** フレームワークなしの最小限の pub/sub ストア。UI はここを購読して再描画する。 */
export class Store {
  private listeners = new Set<Listener>();
  constructor(public state: AppState) {}

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const l of this.listeners) l();
  }

  setPlaying(playing: boolean): void {
    this.state.playing = playing;
    this.emit();
  }

  updateMaster(patch: Partial<MasterParams>): void {
    Object.assign(this.state.master, patch);
    this.emit();
  }

  updatePartParams(id: PartId, patch: Partial<PartParams>): void {
    Object.assign(this.state.parts[id].params, patch);
    this.emit();
  }

  /** パターン文字列を更新する。パース失敗時は無視し、直前の有効なパターンを維持する。 */
  setPartPattern(id: PartId, text: string): boolean {
    const parsed = tryParsePattern(text);
    const part = this.state.parts[id];
    part.patternText = text;
    if (parsed) {
      part.pattern = parsed;
      this.emit();
      return true;
    }
    this.emit();
    return false;
  }
}
