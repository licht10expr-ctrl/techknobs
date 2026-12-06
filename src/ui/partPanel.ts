import { mapCutoff, mapDecay, mapResonance, type PartKind } from "../audio/params";
import type { ArpMode } from "../music/arpeggiator";
import { Knob } from "./knob";
import { createStepPad } from "./steppad";
import { toggleStepText } from "./steppad";
import { randomizeMelodyPattern, randomizePattern } from "./randomize";
import type { ArpConfig, PartId, PartParams, Store } from "../state/store";

const DEFAULT_LABEL: Record<PartKind, string> = {
  kick: "bd",
  hat: "hh",
  bass: "x",
  noise: "x",
  melody: "0",
};

const ARP_MODE_LABELS: Record<ArpMode, string> = {
  up: "アップ",
  down: "ダウン",
  updown: "アップダウン",
  random: "ランダム",
};
const ARP_MODE_ORDER: ArpMode[] = ["up", "down", "updown", "random"];

const PERCENT = (v: number) => `${Math.round(v * 100)}%`;
const formatHz = (hz: number) => (hz >= 1000 ? `${(hz / 1000).toFixed(1)}k` : `${Math.round(hz)}Hz`);

export class PartPanel {
  readonly el: HTMLElement;
  private readonly patternInput: HTMLInputElement;
  private readonly stepPad = createStepPad((index) => this.handleToggleStep(index));
  private readonly muteBtn: HTMLButtonElement;
  private readonly soloBtn: HTMLButtonElement;
  private flashTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly store: Store,
    private readonly id: PartId,
    private readonly accentClass: string,
  ) {
    const part = store.state.parts[id];

    this.el = document.createElement("section");
    this.el.className = `part-panel ${accentClass}`;

    const header = document.createElement("div");
    header.className = "part-panel__header";
    const title = document.createElement("h2");
    title.textContent = part.name;

    const muteSoloRow = document.createElement("div");
    muteSoloRow.className = "mute-solo-row";
    this.muteBtn = document.createElement("button");
    this.muteBtn.type = "button";
    this.muteBtn.className = "mute-solo-button mute-solo-button--mute";
    this.muteBtn.textContent = "M";
    this.muteBtn.setAttribute("aria-label", `${part.name} ミュート`);
    this.muteBtn.addEventListener("click", () => this.store.toggleMute(this.id));
    this.soloBtn = document.createElement("button");
    this.soloBtn.type = "button";
    this.soloBtn.className = "mute-solo-button mute-solo-button--solo";
    this.soloBtn.textContent = "S";
    this.soloBtn.setAttribute("aria-label", `${part.name} ソロ`);
    this.soloBtn.addEventListener("click", () => this.store.toggleSolo(this.id));
    muteSoloRow.append(this.muteBtn, this.soloBtn);

    const randomizeBtn = document.createElement("button");
    randomizeBtn.type = "button";
    randomizeBtn.className = "ghost-button";
    randomizeBtn.textContent = this.id === "melody" ? "メロディ生成" : "ランダム";
    randomizeBtn.addEventListener("click", () => this.handleRandomize());
    header.append(title, muteSoloRow, randomizeBtn);

    this.patternInput = document.createElement("input");
    this.patternInput.type = "text";
    this.patternInput.className = "pattern-input";
    this.patternInput.value = part.patternText;
    this.patternInput.spellcheck = false;
    this.patternInput.autocapitalize = "off";
    this.patternInput.setAttribute("aria-label", `${part.name} パターン`);
    this.patternInput.addEventListener("input", () => {
      const ok = this.store.setPartPattern(this.id, this.patternInput.value);
      this.patternInput.classList.toggle("pattern-input--invalid", !ok);
      this.stepPad.render(this.store.state.parts[this.id].pattern);
    });

    const knobRow = document.createElement("div");
    knobRow.className = "knob-row";
    knobRow.append(
      this.makeKnob("音量", "volume", part.params.volume, PERCENT),
      this.makeKnob("カットオフ", "cutoff", part.params.cutoff, (v) => formatHz(mapCutoff(this.id, v))),
      this.makeKnob("レゾナンス", "resonance", part.params.resonance, (v) => mapResonance(this.id, v).toFixed(1)),
      this.makeKnob("ディケイ", "decay", part.params.decay, (v) => `${mapDecay(this.id, v).toFixed(2)}s`),
      this.makeKnob("密度", "density", part.params.density, PERCENT),
      this.makeKnob("send", "send", part.params.send, PERCENT),
    );

    this.el.append(header, this.patternInput, this.stepPad.el, knobRow);
    if (part.arp) {
      this.el.append(this.buildArpRow(part.arp));
    }
    this.stepPad.render(part.pattern);
    this.refreshLiveState();
  }

  private buildArpRow(initialArp: ArpConfig): HTMLElement {
    const row = document.createElement("div");
    row.className = "arp-row";

    const label = document.createElement("span");
    label.className = "arp-row__label";
    label.textContent = "アルペジエーター";

    const enabledBtn = document.createElement("button");
    enabledBtn.type = "button";
    enabledBtn.className = "ghost-button toggle-button";
    const syncEnabledLabel = () => {
      const on = this.store.state.parts[this.id].arp?.enabled ?? false;
      enabledBtn.textContent = on ? "ON" : "OFF";
      enabledBtn.classList.toggle("toggle-button--on", on);
    };
    enabledBtn.addEventListener("click", () => {
      const current = this.store.state.parts[this.id].arp?.enabled ?? false;
      this.store.updateArp(this.id, { enabled: !current });
      syncEnabledLabel();
    });

    const modeSelect = document.createElement("select");
    modeSelect.className = "dark-select";
    modeSelect.setAttribute("aria-label", "アルペジオの順序");
    ARP_MODE_ORDER.forEach((mode) => {
      const opt = document.createElement("option");
      opt.value = mode;
      opt.textContent = ARP_MODE_LABELS[mode];
      modeSelect.appendChild(opt);
    });
    modeSelect.value = initialArp.mode;
    modeSelect.addEventListener("change", () => {
      this.store.updateArp(this.id, { mode: modeSelect.value as ArpConfig["mode"] });
    });

    const rateKnob = new Knob({
      label: "レート",
      initial: initialArp.rate,
      min: 1,
      max: 4,
      format: (v) => `${Math.round(v)}連`,
      onChange: (v) => this.store.updateArp(this.id, { rate: Math.round(v) }),
    });

    const rangeKnob = new Knob({
      label: "オクターブ幅",
      initial: initialArp.octaveRange,
      min: 1,
      max: 3,
      format: (v) => `${Math.round(v)}oct`,
      onChange: (v) => this.store.updateArp(this.id, { octaveRange: Math.round(v) }),
    });

    row.append(label, enabledBtn, modeSelect, rateKnob.el, rangeKnob.el);
    syncEnabledLabel();
    return row;
  }

  private makeKnob(label: string, key: keyof PartParams, initial: number, format: (v: number) => string): HTMLElement {
    const knob = new Knob({
      label,
      initial,
      format,
      onChange: (value) => {
        this.store.updatePartParams(this.id, { [key]: value } as Partial<PartParams>);
      },
    });
    return knob.el;
  }

  private handleToggleStep(index: number): void {
    const part = this.store.state.parts[this.id];
    const text = toggleStepText(part.pattern, index, DEFAULT_LABEL[this.id]);
    this.store.setPartPattern(this.id, text);
    this.patternInput.value = text;
    this.stepPad.render(this.store.state.parts[this.id].pattern);
  }

  private handleRandomize(): void {
    const text = this.id === "melody" ? randomizeMelodyPattern() : randomizePattern(this.id);
    this.store.setPartPattern(this.id, text);
    this.patternInput.value = text;
    this.stepPad.render(this.store.state.parts[this.id].pattern);
  }

  /** 再生中のステップを一瞬ハイライトする (視覚的なテンポ確認用)。 */
  flashStep(stepIndex: number, durationMs: number): void {
    if (this.flashTimer) clearTimeout(this.flashTimer);
    this.stepPad.render(this.store.state.parts[this.id].pattern, stepIndex);
    this.flashTimer = setTimeout(() => {
      this.stepPad.render(this.store.state.parts[this.id].pattern, null);
    }, durationMs);
  }

  /** ミュート/ソロの表示をストアの最新状態に合わせる (他パネルやキーボードショートカットからの変更も反映)。 */
  refreshLiveState(): void {
    const entry = this.store.state.live.muteSolo[this.id];
    this.muteBtn.classList.toggle("mute-solo-button--active", entry.mute);
    this.soloBtn.classList.toggle("mute-solo-button--active", entry.solo);
  }
}
