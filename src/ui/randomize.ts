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
  // メロディは randomizeMelodyPattern()、break は randomizeBreakPattern() の方を使うので、
  // ここはどちらもフォールバック用の簡易設定。
  melody: { label: "0", stepCount: 8, hitProbability: 0.6, subdivideProbability: 0 },
  break: { label: "h", stepCount: 8, hitProbability: 0.7, subdivideProbability: 0 },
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

/**
 * メロディ用のランダム生成: スケール度数のランダムウォークでフレーズを作る。
 * 度数はどんな整数でも必ずスケール内の音にマッピングされるので、
 * 生成されたメロディは常に現在のキー/スケールの範囲内で破綻なく鳴る。
 */
export function randomizeMelodyPattern(random: () => number = Math.random): string {
  const stepCount = 8;
  const minDegree = -4;
  const maxDegree = 11;
  let degree = Math.floor(random() * 5); // トニック付近から始める (0..4)
  const tokens: string[] = [];

  for (let i = 0; i < stepCount; i++) {
    if (random() < 0.25) {
      tokens.push("~");
      continue;
    }
    const step = Math.floor(random() * 5) - 2; // -2..+2 の滑らかな動き
    degree = Math.max(minDegree, Math.min(maxDegree, degree + step));
    tokens.push(String(degree));
  }

  if (!tokens.some((t) => t !== "~")) {
    tokens[0] = "0";
  }
  return tokens.join(" ");
}

/**
 * ブレイクビート用のランダム生成: キック("k")/スネア("s")/ハット("h") を
 * それっぽい配置で並べる (キックは強拍寄り、スネアは2・4拍寄り、残りはハット)。
 */
export function randomizeBreakPattern(random: () => number = Math.random): string {
  const stepCount = 8;
  const tokens: string[] = [];
  for (let i = 0; i < stepCount; i++) {
    if (random() < 0.15) {
      tokens.push("~");
      continue;
    }
    const isBackbeat = i === 2 || i === 6; // 2拍目・4拍目寄り
    if (isBackbeat && random() < 0.7) {
      tokens.push("s");
    } else if (i % 4 === 0 && random() < 0.6) {
      tokens.push("k");
    } else {
      tokens.push("h");
    }
  }
  if (!tokens.some((t) => t !== "~")) {
    tokens[0] = "k";
  }
  return tokens.join(" ");
}
