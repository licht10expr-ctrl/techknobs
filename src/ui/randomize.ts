import type { PartKind } from "../audio/params";

interface RandomizeProfile {
  label: string;
  stepCount: number;
  hitProbability: number;
  /** 一部のステップをさらに2〜4分割にする確率 (テクスチャの変化用)。 */
  subdivideProbability: number;
}

const PROFILES: Record<PartKind, RandomizeProfile> = {
  kick: { label: "bd", stepCount: 8, hitProbability: 0.55, subdivideProbability: 0.1 },
  hat: { label: "hh", stepCount: 8, hitProbability: 0.6, subdivideProbability: 0.25 },
  bass: { label: "x", stepCount: 8, hitProbability: 0.5, subdivideProbability: 0.2 },
  noise: { label: "x", stepCount: 4, hitProbability: 0.45, subdivideProbability: 0.15 },
};

/** パートごとの雰囲気に合わせたランダムなミニ記法パターン文字列を生成する。 */
export function randomizePattern(kind: PartKind, random: () => number = Math.random): string {
  const profile = PROFILES[kind];
  const tokens: string[] = [];
  for (let i = 0; i < profile.stepCount; i++) {
    if (random() > profile.hitProbability) {
      tokens.push("~");
      continue;
    }
    if (random() < profile.subdivideProbability) {
      const count = random() < 0.5 ? 2 : 3;
      const children = Array.from({ length: count }, () => (random() < 0.3 ? "~" : profile.label));
      tokens.push(`[${children.join(" ")}]`);
    } else {
      tokens.push(profile.label);
    }
  }
  // 全部レストだと無音になってしまうので、最低1つは必ず鳴らす。
  if (!tokens.some((t) => t !== "~")) {
    tokens[0] = profile.label;
  }
  return tokens.join(" ");
}
