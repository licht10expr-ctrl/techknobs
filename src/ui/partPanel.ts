import { mapCutoff, mapDecay, mapResonance, type PartKind } from "../audio/params";
import type { ArpMode } from "../music/arpeggiator";
import { VOWEL_LABELS, VOWEL_ORDER, type Vowel } from "../audio/vowel";
import { Knob } from "./knob";
import { createStepPad } from "./steppad";
import { toggleStepText } from "./steppad";
import { randomizeBreakPattern, randomizeMelodyPattern, randomizePattern } from "./randomize";
import {
  defaultTransformConfig,
  parseTransformDirectives,
  stringifyTransformDirectives,
  type EveryTransformName,
} from "../pattern/transform";
import type { ArpConfig, PartId, PartParams, Store } from "../state/store";

const DEFAULT_LABEL: Record<PartKind, string> = {
  kick: "bd",
  hat: "hh",
  bass: "x",
  noise: "x",
  melody: "0",
  break: "h",
};

const ARP_MODE_LABELS: Record<ArpMode, string> = {
  up: "アップ",
  down: "ダウン",
  updown: "アップダウン",
  random: "ランダム",
};
const ARP_MODE_ORDER: ArpMode[] = ["up", "down", "updown", "random"];

const EVERY_TRANSFORM_LABELS: Record<EveryTransformName, string> = {
  fast2: "倍速 (fast2)",
  rev: "逆再生 (rev)",
  chop16: "細断 (chop16)",
};
const EVERY_TRANSFORM_ORDER: EveryTransformName[] = ["fast2", "rev", "chop16"];

const BASE_KNOB_KEYS = ["volume", "cutoff", "resonance", "decay", "density", "send"] as const;

const PERCENT = (v: number) => `${Math.round(v * 100)}%`;
const formatHz = (hz: number) => (hz >= 1000 ? `${(hz / 1000).toFixed(1)}k` : `${Math.round(hz)}Hz`);

export class PartPanel {
  readonly el: HTMLElement;
  private readonly patternTextarea: HTMLTextAreaElement;
  private readonly evaluateError: HTMLParagraphElement;
  private readonly stepPad = createStepPad((index) => this.handleToggleStep(index));
  private muteBtn!: HTMLButtonElement;
  private soloBtn!: HTMLButtonElement;
  private readonly baseKnobs: Partial<Record<(typeof BASE_KNOB_KEYS)[number], Knob>> = {};
  private flashTimer: ReturnType<typeof setTimeout> | null = null;

  // 変換 (全パート共通)
  private chopKnob!: Knob;
  private scrambleKnob!: Knob;
  private everyEnabledBtn!: HTMLButtonElement;
  private everyNKnob!: Knob;
  private everyTransformSelect!: HTMLSelectElement;
  private juxBtn!: HTMLButtonElement;
  private lfoEnabledBtn!: HTMLButtonElement;
  private lfoRateKnob!: Knob;
  private lfoWidthKnob!: Knob;

  // メロディ専用
  private irandEnabledBtn: HTMLButtonElement | null = null;
  private irandRangeKnob: Knob | null = null;
  private vowelSelect: HTMLSelectElement | null = null;

  constructor(
    private readonly store: Store,
    private readonly id: PartId,
    private readonly accentClass: string,
  ) {
    const part = store.state.parts[id];

    this.el = document.createElement("section");
    this.el.className = `part-panel ${accentClass}`;

    const header = this.buildHeader(part.name);
    const { wrap: patternEditor, textarea, error } = this.buildPatternEditor(part.patternText);
    this.patternTextarea = textarea;
    this.evaluateError = error;

    const knobRow = document.createElement("div");
    knobRow.className = "knob-row";
    knobRow.append(
      this.makeBaseKnob("音量", "volume", part.params.volume, PERCENT),
      this.makeBaseKnob("カットオフ", "cutoff", part.params.cutoff, (v) => formatHz(mapCutoff(this.id, v))),
      this.makeBaseKnob("レゾナンス", "resonance", part.params.resonance, (v) => mapResonance(this.id, v).toFixed(1)),
      this.makeBaseKnob("ディケイ", "decay", part.params.decay, (v) => `${mapDecay(this.id, v).toFixed(2)}s`),
      this.makeBaseKnob("密度/degrade", "density", part.params.density, PERCENT),
      this.makeBaseKnob("send", "send", part.params.send, PERCENT),
    );

    this.el.append(header, patternEditor, this.stepPad.el, knobRow);
    this.el.append(this.buildTransformRow(part.transform));

    if (part.arp) {
      this.el.append(this.buildArpRow(part.arp));
    }
    if (part.vowel !== undefined) {
      this.el.append(this.buildMelodyExtrasRow(part.transform, part.vowel));
    }

    this.stepPad.render(part.pattern);
    this.refreshLiveState();
  }

  private buildHeader(name: string): HTMLElement {
    const header = document.createElement("div");
    header.className = "part-panel__header";
    const title = document.createElement("h2");
    title.textContent = name;

    const muteSoloRow = document.createElement("div");
    muteSoloRow.className = "mute-solo-row";
    this.muteBtn = document.createElement("button");
    this.muteBtn.type = "button";
    this.muteBtn.className = "mute-solo-button mute-solo-button--mute";
    this.muteBtn.textContent = "M";
    this.muteBtn.setAttribute("aria-label", `${name} ミュート`);
    this.muteBtn.addEventListener("click", () => this.store.toggleMute(this.id));
    this.soloBtn = document.createElement("button");
    this.soloBtn.type = "button";
    this.soloBtn.className = "mute-solo-button mute-solo-button--solo";
    this.soloBtn.textContent = "S";
    this.soloBtn.setAttribute("aria-label", `${name} ソロ`);
    this.soloBtn.addEventListener("click", () => this.store.toggleSolo(this.id));
    muteSoloRow.append(this.muteBtn, this.soloBtn);

    const randomizeBtn = document.createElement("button");
    randomizeBtn.type = "button";
    randomizeBtn.className = "ghost-button";
    randomizeBtn.textContent = this.id === "melody" ? "メロディ生成" : this.id === "break" ? "ブレイク生成" : "ランダム";
    randomizeBtn.addEventListener("click", () => this.handleRandomize());
    header.append(title, muteSoloRow, randomizeBtn);
    return header;
  }

  /**
   * ライブコード風のパターン欄。1行目=ノート/ヒットパターン、2行目(任意)=
   * every/chop/scramble/jux/irand/degrade のミニ記法ディレクティブ。
   * 「評価」ボタンか Ctrl+Enter で確定するまでは音は変わらない (タイプ中に壊れない)。
   */
  private buildPatternEditor(
    patternText: string,
  ): { wrap: HTMLElement; textarea: HTMLTextAreaElement; error: HTMLParagraphElement } {
    const wrap = document.createElement("div");
    wrap.className = "pattern-editor";

    const textarea = document.createElement("textarea");
    textarea.className = "pattern-input";
    textarea.rows = 2;
    textarea.value = patternText;
    textarea.spellcheck = false;
    textarea.autocapitalize = "off";
    textarea.placeholder = "0 2 4 ~ 7 (2行目に任意で every 4 fast2 chop 16 など)";
    textarea.setAttribute("aria-label", "パターン/変換コード");

    const evalRow = document.createElement("div");
    evalRow.className = "evaluate-row";
    const evalBtn = document.createElement("button");
    evalBtn.type = "button";
    evalBtn.className = "ghost-button evaluate-button";
    evalBtn.textContent = "評価 (Ctrl+Enter)";
    evalBtn.addEventListener("click", () => this.handleEvaluate());

    const error = document.createElement("p");
    error.className = "pattern-error";
    evalRow.append(evalBtn, error);

    textarea.addEventListener("input", () => {
      error.textContent = "";
    });
    textarea.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        this.handleEvaluate();
      }
    });

    wrap.append(textarea, evalRow);
    return { wrap, textarea, error };
  }

  private handleEvaluate(): void {
    const lines = this.patternTextarea.value.split("\n");
    const patternLine = (lines[0] ?? "").trim();
    const directiveLine = (lines[1] ?? "").trim();

    if (!patternLine) {
      this.showError("パターンが空です");
      return;
    }
    const patternOk = this.store.setPartPattern(this.id, patternLine);
    if (!patternOk) {
      this.showError("パターンの記法が正しくありません (例: bd ~ bd*2 [x ~ x x] <5 3>)");
      return;
    }

    if (directiveLine) {
      const directives = parseTransformDirectives(directiveLine);
      if (!directives) {
        this.showError("変換の記法が正しくありません (例: every 4 fast2 chop 16 scramble 8 jux)");
        return;
      }
      const { degrade, ...transformPatch } = directives;
      this.store.updateTransform(this.id, transformPatch);
      if (degrade !== undefined) {
        this.store.updatePartParams(this.id, { density: Math.max(0, Math.min(1, 1 - degrade)) });
      }
    } else {
      this.store.updateTransform(this.id, defaultTransformConfig());
    }

    this.evaluateError.textContent = "";
    this.stepPad.render(this.store.state.parts[this.id].pattern);
  }

  private showError(message: string): void {
    this.evaluateError.textContent = message;
  }

  private buildTransformRow(initialTransform: {
    chop: number;
    scramble: number;
    everyEnabled: boolean;
    everyN: number;
    everyTransform: EveryTransformName;
    jux: boolean;
  }): HTMLElement {
    const row = document.createElement("div");
    row.className = "transform-row";

    const label = document.createElement("span");
    label.className = "transform-row__label";
    label.textContent = "変換";

    this.chopKnob = new Knob({
      label: "チョップ",
      initial: initialTransform.chop,
      min: 1,
      max: 32,
      format: (v) => `${Math.round(v)}`,
      onChange: (v) => this.store.updateTransform(this.id, { chop: Math.round(v) }),
    });

    this.scrambleKnob = new Knob({
      label: "スクランブル",
      initial: initialTransform.scramble,
      min: 0,
      max: 16,
      format: (v) => (Math.round(v) <= 1 ? "オフ" : `${Math.round(v)}`),
      onChange: (v) => this.store.updateTransform(this.id, { scramble: Math.round(v) }),
    });

    this.everyEnabledBtn = document.createElement("button");
    this.everyEnabledBtn.type = "button";
    this.everyEnabledBtn.className = "ghost-button toggle-button";
    this.everyEnabledBtn.addEventListener("click", () => {
      const current = this.store.state.parts[this.id].transform.everyEnabled;
      this.store.updateTransform(this.id, { everyEnabled: !current });
      this.syncEveryEnabledLabel();
    });

    this.everyNKnob = new Knob({
      label: "every周期",
      initial: initialTransform.everyN,
      min: 1,
      max: 8,
      format: (v) => `${Math.round(v)}`,
      onChange: (v) => this.store.updateTransform(this.id, { everyN: Math.round(v) }),
    });

    this.everyTransformSelect = document.createElement("select");
    this.everyTransformSelect.className = "dark-select";
    this.everyTransformSelect.setAttribute("aria-label", "every の変換種別");
    EVERY_TRANSFORM_ORDER.forEach((name) => {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = EVERY_TRANSFORM_LABELS[name];
      this.everyTransformSelect.appendChild(opt);
    });
    this.everyTransformSelect.value = initialTransform.everyTransform;
    this.everyTransformSelect.addEventListener("change", () => {
      this.store.updateTransform(this.id, { everyTransform: this.everyTransformSelect.value as EveryTransformName });
    });

    this.juxBtn = document.createElement("button");
    this.juxBtn.type = "button";
    this.juxBtn.className = "ghost-button toggle-button";
    this.juxBtn.addEventListener("click", () => {
      const current = this.store.state.parts[this.id].transform.jux;
      this.store.updateTransform(this.id, { jux: !current });
      this.syncJuxLabel();
    });

    this.lfoEnabledBtn = document.createElement("button");
    this.lfoEnabledBtn.type = "button";
    this.lfoEnabledBtn.className = "ghost-button toggle-button";
    this.lfoEnabledBtn.addEventListener("click", () => {
      const current = this.store.state.parts[this.id].cutoffLfo.enabled;
      this.store.updateCutoffLfo(this.id, { enabled: !current });
      this.syncLfoEnabledLabel();
    });

    this.lfoRateKnob = new Knob({
      label: "LFOレート",
      initial: this.store.state.parts[this.id].cutoffLfo.rateCycles,
      min: 0.0625,
      max: 4,
      format: (v) => `${v.toFixed(2)}/cyc`,
      onChange: (v) => this.store.updateCutoffLfo(this.id, { rateCycles: v }),
    });

    this.lfoWidthKnob = new Knob({
      label: "LFO幅",
      initial: this.store.state.parts[this.id].cutoffLfo.width,
      min: 0,
      max: 1,
      format: PERCENT,
      onChange: (v) => this.store.updateCutoffLfo(this.id, { width: v }),
    });

    row.append(
      label,
      this.chopKnob.el,
      this.scrambleKnob.el,
      this.everyEnabledBtn,
      this.everyNKnob.el,
      this.everyTransformSelect,
      this.juxBtn,
      this.lfoEnabledBtn,
      this.lfoRateKnob.el,
      this.lfoWidthKnob.el,
    );

    this.syncEveryEnabledLabel();
    this.syncJuxLabel();
    this.syncLfoEnabledLabel();
    return row;
  }

  private buildMelodyExtrasRow(
    initialTransform: { irandEnabled: boolean; irandRange: number },
    initialVowel: Vowel,
  ): HTMLElement {
    const row = document.createElement("div");
    row.className = "transform-row";

    const label = document.createElement("span");
    label.className = "transform-row__label";
    label.textContent = "メロディ専用";

    this.irandEnabledBtn = document.createElement("button");
    this.irandEnabledBtn.type = "button";
    this.irandEnabledBtn.className = "ghost-button toggle-button";
    this.irandEnabledBtn.addEventListener("click", () => {
      const current = this.store.state.parts[this.id].transform.irandEnabled;
      this.store.updateTransform(this.id, { irandEnabled: !current });
      this.syncIrandEnabledLabel();
    });

    this.irandRangeKnob = new Knob({
      label: "irand幅",
      initial: initialTransform.irandRange,
      min: 2,
      max: 16,
      format: (v) => `${Math.round(v)}度`,
      onChange: (v) => this.store.updateTransform(this.id, { irandRange: Math.round(v) }),
    });

    this.vowelSelect = document.createElement("select");
    this.vowelSelect.className = "dark-select";
    this.vowelSelect.setAttribute("aria-label", "母音フォルマント");
    VOWEL_ORDER.forEach((v) => {
      const opt = document.createElement("option");
      opt.value = v;
      opt.textContent = VOWEL_LABELS[v];
      this.vowelSelect!.appendChild(opt);
    });
    this.vowelSelect.value = initialVowel;
    this.vowelSelect.addEventListener("change", () => {
      this.store.setVowel(this.id, this.vowelSelect!.value as Vowel);
    });

    row.append(label, this.irandEnabledBtn, this.irandRangeKnob.el, this.vowelSelect);
    this.syncIrandEnabledLabel();
    return row;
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

  private makeBaseKnob(
    label: string,
    key: (typeof BASE_KNOB_KEYS)[number],
    initial: number,
    format: (v: number) => string,
  ): HTMLElement {
    const knob = new Knob({
      label,
      initial,
      format,
      onChange: (value) => {
        this.store.updatePartParams(this.id, { [key]: value } as Partial<PartParams>);
      },
    });
    this.baseKnobs[key] = knob;
    return knob.el;
  }

  private handleToggleStep(index: number): void {
    const part = this.store.state.parts[this.id];
    const text = toggleStepText(part.pattern, index, DEFAULT_LABEL[this.id]);
    this.store.setPartPattern(this.id, text);
    this.setPatternLine1(text);
    this.stepPad.render(this.store.state.parts[this.id].pattern);
  }

  private handleRandomize(): void {
    const text =
      this.id === "melody" ? randomizeMelodyPattern() : this.id === "break" ? randomizeBreakPattern() : randomizePattern(this.id);
    this.store.setPartPattern(this.id, text);
    this.setPatternLine1(text);
    this.stepPad.render(this.store.state.parts[this.id].pattern);
  }

  private setPatternLine1(text: string): void {
    const lines = this.patternTextarea.value.split("\n");
    lines[0] = text;
    this.patternTextarea.value = lines.join("\n");
  }

  /** 再生中のステップを一瞬ハイライトする (視覚的なテンポ確認用)。 */
  flashStep(stepIndex: number, durationMs: number): void {
    if (this.flashTimer) clearTimeout(this.flashTimer);
    this.stepPad.render(this.store.state.parts[this.id].pattern, stepIndex);
    this.flashTimer = setTimeout(() => {
      this.stepPad.render(this.store.state.parts[this.id].pattern, null);
    }, durationMs);
  }

  private syncEveryEnabledLabel(): void {
    const on = this.store.state.parts[this.id].transform.everyEnabled;
    this.everyEnabledBtn.textContent = `every: ${on ? "ON" : "OFF"}`;
    this.everyEnabledBtn.classList.toggle("toggle-button--on", on);
  }

  private syncJuxLabel(): void {
    const on = this.store.state.parts[this.id].transform.jux;
    this.juxBtn.textContent = `jux: ${on ? "ON" : "OFF"}`;
    this.juxBtn.classList.toggle("toggle-button--on", on);
  }

  private syncLfoEnabledLabel(): void {
    const on = this.store.state.parts[this.id].cutoffLfo.enabled;
    this.lfoEnabledBtn.textContent = `cutoff LFO: ${on ? "ON" : "OFF"}`;
    this.lfoEnabledBtn.classList.toggle("toggle-button--on", on);
  }

  private syncIrandEnabledLabel(): void {
    if (!this.irandEnabledBtn) return;
    const on = this.store.state.parts[this.id].transform.irandEnabled;
    this.irandEnabledBtn.textContent = `irand: ${on ? "ON" : "OFF"}`;
    this.irandEnabledBtn.classList.toggle("toggle-button--on", on);
  }

  /** ミュート/ソロ・各種ノブ・テキスト欄を、ストアの最新状態に (操作中のものを除き) 合わせる。 */
  refreshLiveState(): void {
    const part = this.store.state.parts[this.id];

    const muteSolo = this.store.state.live.muteSolo[this.id];
    this.muteBtn.classList.toggle("mute-solo-button--active", muteSolo.mute);
    this.soloBtn.classList.toggle("mute-solo-button--active", muteSolo.solo);

    for (const key of BASE_KNOB_KEYS) {
      const knob = this.baseKnobs[key];
      if (knob && !knob.isDragging) knob.setValue(part.params[key]);
    }

    if (!this.chopKnob.isDragging) this.chopKnob.setValue(part.transform.chop);
    if (!this.scrambleKnob.isDragging) this.scrambleKnob.setValue(part.transform.scramble);
    if (!this.everyNKnob.isDragging) this.everyNKnob.setValue(part.transform.everyN);
    this.everyTransformSelect.value = part.transform.everyTransform;
    this.syncEveryEnabledLabel();
    this.syncJuxLabel();
    this.syncLfoEnabledLabel();
    if (!this.lfoRateKnob.isDragging) this.lfoRateKnob.setValue(part.cutoffLfo.rateCycles);
    if (!this.lfoWidthKnob.isDragging) this.lfoWidthKnob.setValue(part.cutoffLfo.width);

    if (this.irandRangeKnob && !this.irandRangeKnob.isDragging) {
      this.irandRangeKnob.setValue(part.transform.irandRange);
    }
    this.syncIrandEnabledLabel();
    if (this.vowelSelect && part.vowel !== undefined) {
      this.vowelSelect.value = part.vowel;
    }

    if (document.activeElement !== this.patternTextarea) {
      const lines = this.patternTextarea.value.split("\n");
      const directiveText = stringifyTransformDirectives(part.transform);
      const nextLine0 = part.patternText;
      const nextLine1 = directiveText;
      const changed = lines[0] !== nextLine0 || (lines[1] ?? "") !== nextLine1;
      if (changed) {
        this.patternTextarea.value = nextLine1 ? `${nextLine0}\n${nextLine1}` : nextLine0;
      }
    }
  }
}
