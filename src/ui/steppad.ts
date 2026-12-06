import { type Pattern, type PatternNode, stringifyPattern } from "../pattern/pattern";

/** トップレベルのステップが「鳴る」かどうか (rest 以外は鳴るとみなす)。 */
export function isStepOn(node: PatternNode): boolean {
  return node.type !== "rest";
}

/** 指定したトップレベルのステップだけを on/off 切り替えた新しいパターンを返す。 */
export function toggleStep(pattern: Pattern, index: number, defaultLabel: string): Pattern {
  return pattern.map((node, i): PatternNode => {
    if (i !== index) return node;
    return isStepOn(node) ? { type: "rest" } : { type: "hit", label: defaultLabel };
  });
}

export function toggleStepText(pattern: Pattern, index: number, defaultLabel: string): string {
  return stringifyPattern(toggleStep(pattern, index, defaultLabel));
}

export interface StepPad {
  el: HTMLDivElement;
  render(pattern: Pattern, activeStep?: number | null): void;
}

export function createStepPad(onToggle: (index: number) => void): StepPad {
  const el = document.createElement("div");
  el.className = "steppad";

  function render(pattern: Pattern, activeStep: number | null = null): void {
    el.innerHTML = "";
    pattern.forEach((node, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "steppad__cell";
      if (isStepOn(node)) btn.classList.add("steppad__cell--on");
      if (node.type === "group") btn.classList.add("steppad__cell--sub");
      if (i === activeStep) btn.classList.add("steppad__cell--playing");
      btn.setAttribute("aria-label", `step ${i + 1}`);
      btn.addEventListener("click", () => onToggle(i));
      el.appendChild(btn);
    });
  }

  return { el, render };
}
