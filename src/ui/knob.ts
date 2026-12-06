/**
 * 指で回しやすい大きめのロータリーノブ。縦ドラッグ (マウス/タッチ共通の Pointer Events)
 * で値を変える、ハードウェアシンセ風の UI パーツ。
 */
export interface KnobOptions {
  label: string;
  min?: number;
  max?: number;
  initial: number;
  /** ドラッグ方向を反転させたい場合などに使う感度 (px でフルスイングする距離)。 */
  dragRangePx?: number;
  format?: (value: number) => string;
  onChange: (value: number) => void;
}

const MIN_ANGLE = -135;
const MAX_ANGLE = 135;

export class Knob {
  readonly el: HTMLDivElement;
  private readonly dial: HTMLDivElement;
  private readonly valueEl: HTMLSpanElement;
  private readonly min: number;
  private readonly max: number;
  private readonly dragRangePx: number;
  private readonly format: (value: number) => string;
  private value: number;
  private dragging = false;
  private dragStartY = 0;
  private dragStartValue = 0;

  constructor(private readonly opts: KnobOptions) {
    this.min = opts.min ?? 0;
    this.max = opts.max ?? 1;
    this.dragRangePx = opts.dragRangePx ?? 140;
    this.format = opts.format ?? ((v) => v.toFixed(2));
    this.value = clamp(opts.initial, this.min, this.max);

    this.el = document.createElement("div");
    this.el.className = "knob";
    this.el.tabIndex = 0;
    this.el.setAttribute("role", "slider");
    this.el.setAttribute("aria-label", opts.label);

    this.dial = document.createElement("div");
    this.dial.className = "knob__dial";
    const indicator = document.createElement("div");
    indicator.className = "knob__indicator";
    this.dial.appendChild(indicator);

    const labelEl = document.createElement("div");
    labelEl.className = "knob__label";
    labelEl.textContent = opts.label;

    this.valueEl = document.createElement("div");
    this.valueEl.className = "knob__value";

    this.el.append(this.dial, labelEl, this.valueEl);

    this.bindPointerEvents();
    this.bindKeyboardEvents();
    this.render();
  }

  getValue(): number {
    return this.value;
  }

  /** ドラッグ中はストアからの外部同期で値を上書きしないようにするためのフラグ。 */
  get isDragging(): boolean {
    return this.dragging;
  }

  /** 外部 (他の UI 操作) からの値同期。onChange は呼ばない。 */
  setValue(value: number): void {
    this.value = clamp(value, this.min, this.max);
    this.render();
  }

  private bindPointerEvents(): void {
    this.el.addEventListener("pointerdown", (e) => {
      this.dragging = true;
      this.dragStartY = e.clientY;
      this.dragStartValue = this.value;
      this.el.setPointerCapture(e.pointerId);
      this.el.classList.add("knob--active");
      e.preventDefault();
    });

    this.el.addEventListener("pointermove", (e) => {
      if (!this.dragging) return;
      const deltaY = this.dragStartY - e.clientY;
      const range = this.max - this.min;
      const delta = (deltaY / this.dragRangePx) * range;
      this.setValue(this.dragStartValue + delta);
      this.opts.onChange(this.value);
    });

    const endDrag = (e: PointerEvent) => {
      if (!this.dragging) return;
      this.dragging = false;
      this.el.classList.remove("knob--active");
      try {
        this.el.releasePointerCapture(e.pointerId);
      } catch {
        // noop
      }
    };
    this.el.addEventListener("pointerup", endDrag);
    this.el.addEventListener("pointercancel", endDrag);
  }

  private bindKeyboardEvents(): void {
    this.el.addEventListener("keydown", (e) => {
      const step = (this.max - this.min) / 100;
      if (e.key === "ArrowUp" || e.key === "ArrowRight") {
        this.setValue(this.value + step);
        this.opts.onChange(this.value);
        e.preventDefault();
      } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
        this.setValue(this.value - step);
        this.opts.onChange(this.value);
        e.preventDefault();
      }
    });
  }

  private render(): void {
    const t = (this.value - this.min) / (this.max - this.min || 1);
    const angle = MIN_ANGLE + t * (MAX_ANGLE - MIN_ANGLE);
    this.dial.style.transform = `rotate(${angle}deg)`;
    this.valueEl.textContent = this.format(this.value);
    this.el.setAttribute("aria-valuenow", this.value.toFixed(3));
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
