import { Knob } from "./knob";
import type { DelayTimeMode } from "../audio/params";
import type { MasterParams, Store } from "../state/store";
import type { AudioEngine } from "../audio/engine";

const PERCENT = (v: number) => `${Math.round(v * 100)}%`;
const DELAY_TIME_ORDER: DelayTimeMode[] = ["1/16", "1/8", "1/4", "1/3"];
const DELAY_TIME_LABELS: Record<DelayTimeMode, string> = {
  "1/16": "1/16 拍",
  "1/8": "1/8 拍",
  "1/4": "1/4 拍",
  "1/3": "1/3 拍 (3連)",
};

export class MasterPanel {
  readonly el: HTMLElement;
  private readonly playButton: HTMLButtonElement;
  private readonly liveModeBtn: HTMLButtonElement;
  private readonly quantizeBtn: HTMLButtonElement;
  private readonly buildKnob: Knob;
  private readonly masterKnobs: Partial<Record<keyof MasterParams, Knob>> = {};
  private delayTimeSelect!: HTMLSelectElement;

  constructor(private readonly store: Store, private readonly engine: AudioEngine) {
    const master = store.state.master;

    this.el = document.createElement("section");
    this.el.className = "master-panel";

    this.playButton = document.createElement("button");
    this.playButton.type = "button";
    this.playButton.className = "play-button";
    this.updatePlayLabel();
    this.playButton.addEventListener("click", () => this.togglePlay());

    this.buildKnob = new Knob({
      label: "ビルドアップ",
      initial: store.state.live.buildLevel,
      min: 0,
      max: 1,
      format: (v) => `${Math.round(v * 100)}%`,
      onChange: (v) => this.store.applyBuildMacro(v),
    });

    const knobRow = document.createElement("div");
    knobRow.className = "knob-row";
    knobRow.append(
      this.makeKnob("BPM", "bpm", master.bpm, 60, 180, (v) => Math.round(v).toString()),
      this.makeKnob("スウィング", "swing", master.swing, 0, 0.5, PERCENT),
      this.makeKnob("マスター音量", "masterVolume", master.masterVolume, 0, 1, PERCENT),
      this.makeKnob("マスターフィルター", "filterCutoff", master.filterCutoff, 0, 1, PERCENT),
      this.makeKnob("フィルターレゾナンス", "filterResonance", master.filterResonance, 0, 1, PERCENT),
      this.makeKnob("ディレイ", "delaySend", master.delaySend, 0, 1, PERCENT),
      this.makeKnob("ディレイFB", "delayFeedback", master.delayFeedback, 0, 1, PERCENT),
      this.makeKnob("ルーム", "reverbSend", master.reverbSend, 0, 1, PERCENT),
      this.makeKnob("サイズ", "reverbSize", master.reverbSize, 0, 1, PERCENT),
      this.buildKnob.el,
    );

    const delayTimeRow = document.createElement("div");
    delayTimeRow.className = "live-controls-row";
    const delayTimeLabel = document.createElement("span");
    delayTimeLabel.className = "transform-row__label";
    delayTimeLabel.textContent = "ディレイタイム";
    this.delayTimeSelect = document.createElement("select");
    this.delayTimeSelect.className = "dark-select";
    this.delayTimeSelect.setAttribute("aria-label", "ディレイタイム (サイクル同期)");
    DELAY_TIME_ORDER.forEach((mode) => {
      const opt = document.createElement("option");
      opt.value = mode;
      opt.textContent = DELAY_TIME_LABELS[mode];
      this.delayTimeSelect.appendChild(opt);
    });
    this.delayTimeSelect.value = master.delayTimeMode;
    this.delayTimeSelect.addEventListener("change", () => {
      this.store.updateMaster({ delayTimeMode: this.delayTimeSelect.value as DelayTimeMode });
    });
    delayTimeRow.append(delayTimeLabel, this.delayTimeSelect);

    const liveRow = document.createElement("div");
    liveRow.className = "live-controls-row";

    this.quantizeBtn = document.createElement("button");
    this.quantizeBtn.type = "button";
    this.quantizeBtn.className = "ghost-button toggle-button";
    this.quantizeBtn.addEventListener("click", () => {
      this.store.setQuantize(!this.store.state.live.quantize);
      this.syncToggleLabels();
    });

    this.liveModeBtn = document.createElement("button");
    this.liveModeBtn.type = "button";
    this.liveModeBtn.className = "ghost-button toggle-button";
    this.liveModeBtn.addEventListener("click", () => void this.toggleLiveMode());

    liveRow.append(this.quantizeBtn, this.liveModeBtn);

    const outputRow = document.createElement("div");
    outputRow.className = "output-device-row";
    void this.setupOutputDeviceUI(outputRow);

    const limiterNote = document.createElement("p");
    limiterNote.className = "fallback-note";
    limiterNote.textContent = "マスターにはスピーカー保護用のリミッターが常時かかっています。";

    this.el.append(this.playButton, knobRow, delayTimeRow, liveRow, outputRow, limiterNote);
    this.syncToggleLabels();
  }

  private makeKnob(
    label: string,
    key: keyof MasterParams,
    initial: number,
    min: number,
    max: number,
    format: (v: number) => string,
  ): HTMLElement {
    const knob = new Knob({
      label,
      initial,
      min,
      max,
      format,
      onChange: (value) => {
        this.store.updateMaster({ [key]: value } as Partial<MasterParams>);
      },
    });
    this.masterKnobs[key] = knob;
    return knob.el;
  }

  /** ビルドアップ・マクロ等、ノブ以外の経路での変更をノブの表示に反映する。 */
  refreshLiveState(): void {
    const master = this.store.state.master;
    for (const key of Object.keys(this.masterKnobs) as (keyof MasterParams)[]) {
      const knob = this.masterKnobs[key];
      if (knob && !knob.isDragging) knob.setValue(master[key] as number);
    }
    if (!this.buildKnob.isDragging) this.buildKnob.setValue(this.store.state.live.buildLevel);
    this.delayTimeSelect.value = master.delayTimeMode;
  }

  async togglePlay(): Promise<void> {
    if (this.store.state.playing) {
      this.engine.stop();
    } else {
      await this.engine.start();
    }
    this.updatePlayLabel();
  }

  updatePlayLabel(): void {
    const playing = this.store.state.playing;
    this.playButton.textContent = playing ? "■ 停止" : "▶ 再生";
    this.playButton.classList.toggle("play-button--active", playing);
  }

  private async toggleLiveMode(): Promise<void> {
    const next = !this.store.state.live.liveMode;
    this.store.setLiveMode(next);
    document.body.classList.toggle("live-mode", next);
    try {
      if (next && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else if (!next && document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // フルスクリーンが拒否/非対応でも、大型コントロール表示自体は続行する。
    }
    this.syncToggleLabels();
  }

  private syncToggleLabels(): void {
    const quantizeOn = this.store.state.live.quantize;
    this.quantizeBtn.textContent = `クオンタイズ: ${quantizeOn ? "ON" : "OFF"}`;
    this.quantizeBtn.classList.toggle("toggle-button--on", quantizeOn);

    const liveModeOn = this.store.state.live.liveMode;
    this.liveModeBtn.textContent = liveModeOn ? "ライブモード: ON" : "ライブモード";
    this.liveModeBtn.classList.toggle("toggle-button--on", liveModeOn);
  }

  private async setupOutputDeviceUI(container: HTMLElement): Promise<void> {
    const canEnumerate = typeof navigator !== "undefined" && !!navigator.mediaDevices?.enumerateDevices;
    if (!this.engine.supportsOutputDeviceSelection() || !canEnumerate) {
      const note = document.createElement("p");
      note.className = "fallback-note";
      note.textContent =
        "このブラウザは出力デバイスの切り替え(setSinkId)に対応していません。OS側の既定の出力デバイスが使われます。";
      container.appendChild(note);
      return;
    }

    const select = document.createElement("select");
    select.className = "dark-select";
    select.setAttribute("aria-label", "出力デバイス");
    select.addEventListener("change", () => {
      void this.engine.setOutputDevice(select.value || null);
    });

    const refreshBtn = document.createElement("button");
    refreshBtn.type = "button";
    refreshBtn.className = "ghost-button";
    refreshBtn.textContent = "出力デバイス更新";
    refreshBtn.addEventListener("click", () => void this.refreshOutputDevices(select));

    container.append(select, refreshBtn);
    await this.refreshOutputDevices(select);
  }

  private async refreshOutputDevices(select: HTMLSelectElement): Promise<void> {
    const devices = await this.engine.listOutputDevices();
    const previous = select.value;
    select.innerHTML = "";

    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = "既定のスピーカー";
    select.appendChild(defaultOption);

    devices.forEach((device, i) => {
      const opt = document.createElement("option");
      opt.value = device.deviceId;
      opt.textContent = device.label || `出力デバイス ${i + 1}`;
      select.appendChild(opt);
    });

    if (devices.some((d) => d.deviceId === previous)) select.value = previous;
  }
}
