import { mapCutoff, mapDecay, mapResonance, type PartKind } from "../audio/params";
import { Knob } from "./knob";
import { createStepPad } from "./steppad";
import { toggleStepText } from "./steppad";
import { randomizePattern } from "./randomize";
import type { PartId, PartParams, Store } from "../state/store";

const DEFAULT_LABEL: Record<PartKind, string> = {
  kick: "bd",
  hat: "hh",
  bass: "x",
  noise: "x",
};

const PERCENT = (v: number) => `${Math.round(v * 100)}%`;
const formatHz = (hz: number) => (hz >= 1000 ? `${(hz / 1000).toFixed(1)}k` : `${Math.round(hz)}Hz`);

export class PartPanel {
  readonly el: HTMLElement;
  private readonly patternInput: HTMLInputElement;
  private readonly stepPad = createStepPad((index) => this.handleToggleStep(index));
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
    const randomizeBtn = document.createElement("button");
    randomizeBtn.type = "button";
    randomizeBtn.className = "ghost-button";
    randomizeBtn.textContent = "ランダム";
    randomizeBtn.addEventListener("click", () => this.handleRandomize());
    header.append(title, randomizeBtn);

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
    this.stepPad.render(part.pattern);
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
    const text = randomizePattern(this.id);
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
}
