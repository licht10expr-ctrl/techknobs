import { Knob } from "./knob";
import type { MasterParams, Store } from "../state/store";
import type { AudioEngine } from "../audio/engine";

const PERCENT = (v: number) => `${Math.round(v * 100)}%`;

export class MasterPanel {
  readonly el: HTMLElement;
  private readonly playButton: HTMLButtonElement;

  constructor(private readonly store: Store, private readonly engine: AudioEngine) {
    const master = store.state.master;

    this.el = document.createElement("section");
    this.el.className = "master-panel";

    this.playButton = document.createElement("button");
    this.playButton.type = "button";
    this.playButton.className = "play-button";
    this.updatePlayLabel();
    this.playButton.addEventListener("click", () => this.togglePlay());

    const knobRow = document.createElement("div");
    knobRow.className = "knob-row";
    knobRow.append(
      this.makeKnob("BPM", "bpm", master.bpm, 60, 180, (v) => Math.round(v).toString()),
      this.makeKnob("スウィング", "swing", master.swing, 0, 0.5, PERCENT),
      this.makeKnob("マスターフィルター", "filterCutoff", master.filterCutoff, 0, 1, PERCENT),
      this.makeKnob("フィルターレゾナンス", "filterResonance", master.filterResonance, 0, 1, PERCENT),
      this.makeKnob("ディレイ", "delaySend", master.delaySend, 0, 1, PERCENT),
      this.makeKnob("リバーブ", "reverbSend", master.reverbSend, 0, 1, PERCENT),
    );

    this.el.append(this.playButton, knobRow);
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
    return knob.el;
  }

  private async togglePlay(): Promise<void> {
    if (this.store.state.playing) {
      this.engine.stop();
    } else {
      await this.engine.start();
    }
    this.updatePlayLabel();
  }

  private updatePlayLabel(): void {
    const playing = this.store.state.playing;
    this.playButton.textContent = playing ? "■ 停止" : "▶ 再生";
    this.playButton.classList.toggle("play-button--active", playing);
  }
}
