import "./styles.css";
import { AudioEngine } from "./audio/engine";
import { createDefaultState, Store, type PartId } from "./state/store";
import { MasterPanel } from "./ui/masterPanel";
import { PartPanel } from "./ui/partPanel";
import { KeyPanel } from "./ui/keyPanel";

const ACCENT_CLASS: Record<string, string> = {
  kick: "part-panel--kick",
  hat: "part-panel--hat",
  bass: "part-panel--bass",
  noise: "part-panel--noise",
  melody: "part-panel--melody",
};

/** ミュート(1-5)/ソロ(Shift+1-5) のキーボードショートカット割り当て。 */
const MUTE_SOLO_KEYS: Record<string, PartId> = {
  Digit1: "kick",
  Digit2: "hat",
  Digit3: "bass",
  Digit4: "noise",
  Digit5: "melody",
};

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || el.isContentEditable;
}

function main(): void {
  const app = document.querySelector<HTMLDivElement>("#app");
  if (!app) throw new Error("#app not found");

  const store = new Store(createDefaultState());
  const engine = new AudioEngine(store);

  const header = document.createElement("header");
  header.className = "app-header";
  const title = document.createElement("h1");
  title.textContent = "TECHKNOBS";
  const subtitle = document.createElement("p");
  subtitle.textContent = "テックノブズ — つまみを回すだけでテクノループをライブコーディング風に演奏";
  header.append(title, subtitle);

  const masterPanel = new MasterPanel(store, engine);
  const keyPanel = new KeyPanel(store, engine);

  const partsGrid = document.createElement("div");
  partsGrid.className = "parts-grid";

  const partPanels = store.state.partOrder.map((id) => {
    const panel = new PartPanel(store, id, ACCENT_CLASS[id] ?? "");
    partsGrid.appendChild(panel.el);
    return [id, panel] as const;
  });
  const panelsById = new Map(partPanels);

  app.append(header, masterPanel.el, keyPanel.el, partsGrid);

  // ノブ/パターンが変わったら、音を止めずに AudioParam へ即時反映する。
  // ミュート/ソロの表示も、キーボードショートカット等からの変更に追従させる。
  store.subscribe(() => {
    engine.applyContinuousParams();
    for (const panel of panelsById.values()) panel.refreshLiveState();
    keyPanel.refreshLiveState();
    masterPanel.refreshLiveState();
  });

  // 再生中のステップをパッド上でハイライトし、リズムが見た目でも分かるようにする。
  engine.onStep((hits) => {
    const ctx = engine.audioContext;
    if (!ctx) return;
    const bpm = store.state.master.bpm;
    for (const hit of hits) {
      const delayMs = Math.max(0, (hit.time - ctx.currentTime) * 1000);
      const stepMs = ((60 / bpm) * 4 * 1000) / Math.max(1, hit.stepCount);
      const flashMs = Math.max(60, stepMs * 0.8);
      setTimeout(() => panelsById.get(hit.partId)?.flashStep(hit.stepIndex, flashMs), delayMs);
    }
  });

  // PCキーボードでのライブ演奏 + ショートカット (スペース=再生/停止, 1-5=ミュート,
  // Shift+1-5=ソロ, Z/X=ライブ演奏オクターブ上下)。文字入力中は無効化する。
  window.addEventListener("keydown", (e) => {
    if (isTypingTarget(e.target) || e.repeat) return;

    if (e.code === "Space") {
      e.preventDefault();
      void masterPanel.togglePlay();
      return;
    }
    if (e.code === "KeyZ") {
      store.setOctaveShift(store.state.live.octaveShift - 1);
      return;
    }
    if (e.code === "KeyX") {
      store.setOctaveShift(store.state.live.octaveShift + 1);
      return;
    }
    const muteSoloTarget = MUTE_SOLO_KEYS[e.code];
    if (muteSoloTarget) {
      if (e.shiftKey) store.toggleSolo(muteSoloTarget);
      else store.toggleMute(muteSoloTarget);
      return;
    }
    if (keyPanel.handleKeyCode(e.code)) {
      e.preventDefault();
    }
  });

  // バックグラウンドから復帰したとき、AudioContext のサスペンドと Wake Lock の
  // 自動解除 (ブラウザ仕様) に対応して再生を継続する。
  document.addEventListener("visibilitychange", () => engine.handleVisibilityChange());
}

/**
 * Capacitor (Android/iOS ネイティブシェル) の WebView 内かどうかを判定する。
 * ネイティブアプリでは dist 一式がすでに端末内に同梱されており、Service Worker
 * によるオフラインキャッシュは不要 (キャッシュ層が二重になるだけで意味がない)
 * どころか、WebView 実装によっては SW 登録自体が不安定なことがあるため、
 * ネイティブシェル内では登録そのものをスキップする。通常の Web/PWA では
 * 従来どおり登録する。
 */
function isCapacitorNativeShell(): boolean {
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap) {
    try {
      if (typeof cap.isNativePlatform === "function" && cap.isNativePlatform()) return true;
    } catch {
      // isNativePlatform が無い/失敗しても、以下のロケーション判定にフォールバックする。
    }
    // Capacitor ランタイムが注入されていて、かつ androidScheme=https (既定) で
    // localhost から配信されている場合もネイティブシェルとみなす。
    if (location.hostname === "localhost" || location.protocol === "capacitor:" || location.protocol === "file:") {
      return true;
    }
  }
  // window.Capacitor が無くても capacitor:/file: スキームなら SW は動作しないので登録しない。
  return location.protocol === "capacitor:" || location.protocol === "file:";
}

function registerServiceWorker(): void {
  if (!("serviceWorker" in navigator)) return;
  if (isCapacitorNativeShell()) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // オフライン対応が使えないだけなので、アプリ自体は通常どおり動かす。
    });
  });
}

main();
registerServiceWorker();
