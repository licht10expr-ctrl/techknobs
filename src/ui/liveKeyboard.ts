/**
 * ライブ演奏用の画面キーボード。スケール度数を2オクターブ分、1列に並べる。
 * 各パッドには対応する PC キーボードのキーを表示するので、
 * マウス/タッチと物理キーボードのどちらで弾いても同じ場所が光る。
 */
export const LIVE_KEY_CODES = [
  "KeyA",
  "KeyS",
  "KeyD",
  "KeyF",
  "KeyG",
  "KeyH",
  "KeyJ",
  "KeyK",
  "KeyL",
  "Semicolon",
  "KeyQ",
  "KeyW",
  "KeyE",
  "KeyR",
  "KeyT",
  "KeyY",
  "KeyU",
  "KeyI",
  "KeyO",
  "KeyP",
];

/** KeyboardEvent.code からスケール度数 (0 始まり) を引く。該当しなければ null。 */
export function degreeForKeyCode(code: string): number | null {
  const index = LIVE_KEY_CODES.indexOf(code);
  return index === -1 ? null : index;
}

function keyLabel(code: string): string {
  if (code === "Semicolon") return ";";
  return code.replace("Key", "");
}

export interface LiveKeyboard {
  el: HTMLDivElement;
  flash(degree: number): void;
}

export function createLiveKeyboard(onTrigger: (degree: number) => void): LiveKeyboard {
  const el = document.createElement("div");
  el.className = "live-keyboard";

  const pads = LIVE_KEY_CODES.map((code, degree) => {
    const pad = document.createElement("button");
    pad.type = "button";
    pad.className = "live-keyboard__pad";
    if (degree >= 10) pad.classList.add("live-keyboard__pad--upper");
    pad.textContent = keyLabel(code);
    pad.setAttribute("aria-label", `度数 ${degree}`);

    let flashTimer: ReturnType<typeof setTimeout> | null = null;
    const flashPad = () => {
      pad.classList.add("live-keyboard__pad--active");
      if (flashTimer) clearTimeout(flashTimer);
      flashTimer = setTimeout(() => pad.classList.remove("live-keyboard__pad--active"), 140);
    };

    pad.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      onTrigger(degree);
      flashPad();
    });

    return { pad, flashPad };
  });

  el.append(...pads.map((p) => p.pad));

  return {
    el,
    flash(degree: number) {
      pads[degree]?.flashPad();
    },
  };
}
