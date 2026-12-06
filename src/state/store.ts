import { type PartKind } from "../audio/params";
import { parsePattern, tryParsePattern, type Pattern } from "../pattern/pattern";
import type { ArpMode } from "../music/arpeggiator";
import type { KeyConfig } from "../music/scale";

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

export interface ArpConfig {
  enabled: boolean;
  mode: ArpMode;
  /** 1ヒットあたりの粒の数。 */
  rate: number;
  /** オクターブ幅 (1..3)。 */
  octaveRange: number;
}

export interface PartState {
  id: PartId;
  name: string;
  patternText: string;
  pattern: Pattern;
  params: PartParams;
  /** melody パートのみが持つアルペジエーター設定。 */
  arp?: ArpConfig;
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
  /** 0..1 マスターボリューム (常時オンのリミッターの手前)。 */
  masterVolume: number;
}

export interface MuteSoloState {
  mute: boolean;
  solo: boolean;
}

export interface LiveState {
  /** on のとき、鍵盤/PCキーボードでのライブ入力を次の16分音符にそろえる。 */
  quantize: boolean;
  /** ライブ鍵盤/PCキーボード入力に対するオクターブ移動 (-2..2)。 */
  octaveShift: number;
  /** 全画面・大型コントロールのライブモード。 */
  liveMode: boolean;
  /** AudioContext/HTMLMediaElement.setSinkId に渡す出力デバイスID。null はデフォルト出力。 */
  outputDeviceId: string | null;
  muteSolo: Record<PartId, MuteSoloState>;
}

export interface AppState {
  playing: boolean;
  master: MasterParams;
  parts: Record<PartId, PartState>;
  partOrder: PartId[];
  key: KeyConfig;
  live: LiveState;
}

const PART_DEFS: { id: PartId; name: string; patternText: string; params: PartParams; arp?: ArpConfig }[] = [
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
  {
    id: "melody",
    name: "メロディ/アルペジオ",
    patternText: "0 ~ 4 ~ 7 ~ 4 ~",
    params: { volume: 0.55, cutoff: 0.55, resonance: 0.3, decay: 0.3, density: 1, send: 0.25 },
    arp: { enabled: false, mode: "up", rate: 2, octaveRange: 1 },
  },
];

export function createDefaultState(): AppState {
  const parts = {} as Record<PartId, PartState>;
  const muteSolo = {} as Record<PartId, MuteSoloState>;
  for (const def of PART_DEFS) {
    parts[def.id] = {
      id: def.id,
      name: def.name,
      patternText: def.patternText,
      pattern: parsePattern(def.patternText),
      params: { ...def.params },
      arp: def.arp ? { ...def.arp } : undefined,
    };
    muteSolo[def.id] = { mute: false, solo: false };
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
      masterVolume: 0.85,
    },
    parts,
    partOrder: PART_DEFS.map((d) => d.id),
    key: { root: 0, scale: "naturalMinor", octave: 3 },
    live: {
      quantize: true,
      octaveShift: 0,
      liveMode: false,
      outputDeviceId: null,
      muteSolo,
    },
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

  updateKey(patch: Partial<KeyConfig>): void {
    Object.assign(this.state.key, patch);
    this.emit();
  }

  updateArp(id: PartId, patch: Partial<ArpConfig>): void {
    const part = this.state.parts[id];
    if (!part.arp) return;
    Object.assign(part.arp, patch);
    this.emit();
  }

  setQuantize(quantize: boolean): void {
    this.state.live.quantize = quantize;
    this.emit();
  }

  setOctaveShift(shift: number): void {
    this.state.live.octaveShift = Math.max(-2, Math.min(2, shift));
    this.emit();
  }

  setLiveMode(liveMode: boolean): void {
    this.state.live.liveMode = liveMode;
    this.emit();
  }

  setOutputDeviceId(id: string | null): void {
    this.state.live.outputDeviceId = id;
    this.emit();
  }

  toggleMute(id: PartId): void {
    const entry = this.state.live.muteSolo[id];
    entry.mute = !entry.mute;
    this.emit();
  }

  toggleSolo(id: PartId): void {
    const entry = this.state.live.muteSolo[id];
    entry.solo = !entry.solo;
    this.emit();
  }

  /** 現在のミュート/ソロ状態を踏まえた、そのパートが実際に鳴るべきかどうか。 */
  isPartAudible(id: PartId): boolean {
    const muteSolo = this.state.live.muteSolo;
    const anySolo = this.state.partOrder.some((p) => muteSolo[p].solo);
    if (anySolo) return muteSolo[id].solo;
    return !muteSolo[id].mute;
  }
}
