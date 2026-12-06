import { ROOT_NAMES, SCALE_LABELS, SCALE_ORDER, type ScaleName } from "../music/scale";
import { Knob } from "./knob";
import { createLiveKeyboard, degreeForKeyCode, type LiveKeyboard } from "./liveKeyboard";
import type { Store } from "../state/store";
import type { AudioEngine } from "../audio/engine";

/**
 * キー(ルート/スケール/オクターブ)の選択と、ライブ演奏用のスケール鍵盤をまとめたパネル。
 * ルート/スケールはプルダウンで選ぶ (ノブで12音を選ばせるより確実で分かりやすいため)。
 */
export class KeyPanel {
  readonly el: HTMLElement;
  readonly liveKeyboard: LiveKeyboard;
  private readonly octaveValueEl: HTMLSpanElement;

  constructor(private readonly store: Store, private readonly engine: AudioEngine) {
    const key = store.state.key;

    this.el = document.createElement("section");
    this.el.className = "key-panel";

    const title = document.createElement("h2");
    title.textContent = "キー / スケール";

    const selectRow = document.createElement("div");
    selectRow.className = "key-panel__selects";

    const rootSelect = document.createElement("select");
    rootSelect.className = "dark-select";
    rootSelect.setAttribute("aria-label", "ルート音");
    ROOT_NAMES.forEach((name, i) => {
      const opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = name;
      rootSelect.appendChild(opt);
    });
    rootSelect.value = String(key.root);
    rootSelect.addEventListener("change", () => {
      this.store.updateKey({ root: Number(rootSelect.value) });
    });

    const scaleSelect = document.createElement("select");
    scaleSelect.className = "dark-select";
    scaleSelect.setAttribute("aria-label", "スケール");
    SCALE_ORDER.forEach((name) => {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = SCALE_LABELS[name];
      scaleSelect.appendChild(opt);
    });
    scaleSelect.value = key.scale;
    scaleSelect.addEventListener("change", () => {
      this.store.updateKey({ scale: scaleSelect.value as ScaleName });
    });

    const octaveKnob = new Knob({
      label: "オクターブ",
      initial: key.octave,
      min: 1,
      max: 6,
      format: (v) => Math.round(v).toString(),
      onChange: (v) => this.store.updateKey({ octave: Math.round(v) }),
    });

    selectRow.append(rootSelect, scaleSelect, octaveKnob.el);

    this.liveKeyboard = createLiveKeyboard((degree) => {
      void this.engine.playLiveNote(degree);
    });

    const octaveShiftRow = document.createElement("div");
    octaveShiftRow.className = "octave-shift-row";
    const octaveShiftLabel = document.createElement("span");
    octaveShiftLabel.textContent = "ライブ演奏オクターブ (Z/X)";
    const octaveDownBtn = document.createElement("button");
    octaveDownBtn.type = "button";
    octaveDownBtn.className = "ghost-button";
    octaveDownBtn.textContent = "オクターブ-";
    this.octaveValueEl = document.createElement("span");
    this.octaveValueEl.className = "octave-shift-row__value";
    const octaveUpBtn = document.createElement("button");
    octaveUpBtn.type = "button";
    octaveUpBtn.className = "ghost-button";
    octaveUpBtn.textContent = "オクターブ+";
    octaveDownBtn.addEventListener("click", () => this.shiftOctave(-1));
    octaveUpBtn.addEventListener("click", () => this.shiftOctave(1));
    this.refreshLiveState();
    octaveShiftRow.append(octaveShiftLabel, octaveDownBtn, this.octaveValueEl, octaveUpBtn);

    const keyboardHint = document.createElement("p");
    keyboardHint.className = "key-panel__hint";
    keyboardHint.textContent =
      "クリック/タップか、PCキーボードの A S D F G H J K L ; (下段オクターブ) / Q W E R T Y U I O P (上段オクターブ) で演奏できます。";

    this.el.append(title, selectRow, this.liveKeyboard.el, octaveShiftRow, keyboardHint);
  }

  /** ライブ演奏オクターブの表示をストアの最新状態に合わせる (Z/X キー操作等も反映)。 */
  refreshLiveState(): void {
    const v = this.store.state.live.octaveShift;
    this.octaveValueEl.textContent = v > 0 ? `+${v}` : String(v);
  }

  private shiftOctave(delta: number): void {
    this.store.setOctaveShift(this.store.state.live.octaveShift + delta);
    this.refreshLiveState();
  }

  /** PCキーボードのキーで押せたら true を返しつつ、鍵盤をフラッシュしてノートを鳴らす。 */
  handleKeyCode(code: string): boolean {
    const degree = degreeForKeyCode(code);
    if (degree === null) return false;
    void this.engine.playLiveNote(degree);
    this.liveKeyboard.flash(degree);
    return true;
  }
}
