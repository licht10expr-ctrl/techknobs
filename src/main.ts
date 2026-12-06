import "./styles.css";
import { AudioEngine } from "./audio/engine";
import { createDefaultState, Store } from "./state/store";
import { MasterPanel } from "./ui/masterPanel";
import { PartPanel } from "./ui/partPanel";

const ACCENT_CLASS: Record<string, string> = {
  kick: "part-panel--kick",
  hat: "part-panel--hat",
  bass: "part-panel--bass",
  noise: "part-panel--noise",
};

function main(): void {
  const app = document.querySelector<HTMLDivElement>("#app");
  if (!app) throw new Error("#app not found");

  const store = new Store(createDefaultState());
  const engine = new AudioEngine(store);

  const header = document.createElement("header");
  header.className = "app-header";
  const title = document.createElement("h1");
  title.textContent = "TECHNO KNOBS";
  const subtitle = document.createElement("p");
  subtitle.textContent = "つまみを回すだけでテクノループをライブコーディング風に演奏";
  header.append(title, subtitle);

  const masterPanel = new MasterPanel(store, engine);

  const partsGrid = document.createElement("div");
  partsGrid.className = "parts-grid";

  const partPanels = store.state.partOrder.map((id) => {
    const panel = new PartPanel(store, id, ACCENT_CLASS[id] ?? "");
    partsGrid.appendChild(panel.el);
    return [id, panel] as const;
  });
  const panelsById = new Map(partPanels);

  app.append(header, masterPanel.el, partsGrid);

  // ノブ/パターンが変わったら、音を止めずに AudioParam へ即時反映する。
  store.subscribe(() => engine.applyContinuousParams());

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
}

main();
