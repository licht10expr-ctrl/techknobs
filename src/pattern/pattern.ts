/**
 * Tidal風ミニ記法のデータ構造とパーサー。
 *
 * 文法 (このアプリで対応する範囲):
 *   Pattern := Token (whitespace Token)*
 *   Token   := "~"                 (rest)
 *            | Name ("*" Int)?     (hit, 任意で "*N" 連打。Name は負号を含んでよい)
 *            | "[" Pattern "]"     (グループ = 1 ステップ枠をさらに等分割)
 *            | "<" Pattern ">"     (交互 = 1 ステップ枠の中身をサイクルごとに切り替え)
 *
 * 例:
 *   "bd ~ bd ~"   -> 4ステップ、1番目と3番目にヒット
 *   "bd*4"        -> 1ステップ枠を4等分してすべてヒット
 *   "[x ~ x x]"   -> 1ステップ枠を4等分し、ヒット/レスト/ヒット/ヒット
 *   "<5 3>"       -> 1サイクル目は 5、2サイクル目は 3、3サイクル目はまた5…と交互に鳴る
 *
 * どの名前 (bd, hh, x, 0, -2, ...) を書いてもそのパートの音が鳴る。名前自体は
 * 表示上のラベルとしてのみ保持する (メロディパートでは整数のスケール度数として解釈される)。
 */

export type PatternNode =
  | { type: "rest" }
  | { type: "hit"; label: string }
  | { type: "group"; children: PatternNode[] }
  | { type: "alt"; options: PatternNode[] };

export type Pattern = PatternNode[];

export class PatternParseError extends Error {}

/** パターン文字列をトップレベルのトークン列(= Pattern)にパースする。 */
export function parsePattern(source: string): Pattern {
  const tokens = tokenize(source);
  const { nodes, rest } = parseSequence(tokens);
  if (rest.length > 0) {
    throw new PatternParseError(`unexpected token: ${rest[0]}`);
  }
  if (nodes.length === 0) {
    throw new PatternParseError("empty pattern");
  }
  return nodes;
}

/** パース出来ない場合は null を返す安全版 (UI でのライブ入力検証向け)。 */
export function tryParsePattern(source: string): Pattern | null {
  try {
    return parsePattern(source);
  } catch {
    return null;
  }
}

function tokenize(source: string): string[] {
  // "[" "]" "<" ">" は独立トークン、それ以外の空白区切りの連なりは1トークン。
  const out: string[] = [];
  let buf = "";
  for (const ch of source) {
    if (ch === "[" || ch === "]" || ch === "<" || ch === ">") {
      if (buf.length > 0) {
        out.push(buf);
        buf = "";
      }
      out.push(ch);
    } else if (/\s/.test(ch)) {
      if (buf.length > 0) {
        out.push(buf);
        buf = "";
      }
    } else {
      buf += ch;
    }
  }
  if (buf.length > 0) out.push(buf);
  return out;
}

const CLOSERS = new Set(["]", ">"]);

function parseSequence(tokens: string[]): { nodes: PatternNode[]; rest: string[] } {
  const nodes: PatternNode[] = [];
  let rest = tokens;
  while (rest.length > 0 && !CLOSERS.has(rest[0])) {
    const result = parseToken(rest);
    nodes.push(result.node);
    rest = result.rest;
  }
  return { nodes, rest };
}

function parseToken(tokens: string[]): { node: PatternNode; rest: string[] } {
  const [head, ...tail] = tokens;
  if (head === "[" || head === "<") {
    const closer = head === "[" ? "]" : ">";
    const { nodes, rest } = parseSequence(tail);
    if (rest[0] !== closer) {
      throw new PatternParseError(`unterminated group: missing '${closer}'`);
    }
    if (nodes.length === 0) {
      throw new PatternParseError(`empty group '${head}${closer}'`);
    }
    const node: PatternNode =
      head === "["
        ? { type: "group", children: nodes }
        : { type: "alt", options: nodes };
    return { node, rest: rest.slice(1) };
  }
  if (head === "]" || head === ">") {
    throw new PatternParseError(`unexpected '${head}'`);
  }
  if (head === "~") {
    return { node: { type: "rest" }, rest: tail };
  }

  const repeatMatch = head.match(/^(-?[A-Za-z0-9_]+)\*(\d+)$/);
  if (repeatMatch) {
    const [, label, countStr] = repeatMatch;
    const count = parseInt(countStr, 10);
    if (count <= 0) throw new PatternParseError(`invalid repeat count in "${head}"`);
    const children: PatternNode[] = Array.from({ length: count }, () => ({
      type: "hit" as const,
      label,
    }));
    return { node: { type: "group", children }, rest: tail };
  }

  if (!/^-?[A-Za-z0-9_]+$/.test(head)) {
    throw new PatternParseError(`invalid token "${head}"`);
  }
  return { node: { type: "hit", label: head }, rest: tail };
}

/** パターンを元のミニ記法文字列に戻す (ランダム化・プリセット表示用)。 */
export function stringifyPattern(pattern: Pattern): string {
  return pattern.map(stringifyNode).join(" ");
}

function stringifyNode(node: PatternNode): string {
  switch (node.type) {
    case "rest":
      return "~";
    case "hit":
      return node.label;
    case "group": {
      // 全ての子が同じラベルの単純な hit なら "label*N" に短縮する。
      const allSameHit =
        node.children.length > 1 &&
        node.children.every((c) => c.type === "hit") &&
        node.children.every(
          (c) => c.type === "hit" && c.label === (node.children[0] as { label: string }).label,
        );
      if (allSameHit) {
        const label = (node.children[0] as { type: "hit"; label: string }).label;
        return `${label}*${node.children.length}`;
      }
      return `[${node.children.map(stringifyNode).join(" ")}]`;
    }
    case "alt":
      return `<${node.options.map(stringifyNode).join(" ")}>`;
  }
}

/** 1サイクル(0〜1区間)の中で、与えられた PatternNode が占める絶対時間区間ごとの
 *  "トリガー" リストに展開する。 group は等分割し、再帰的に下る。 */
export interface FlatHit {
  /** サイクル内の開始位置 (0〜1) */
  start: number;
  /** サイクル内の長さ (0〜1) */
  duration: number;
  label: string;
}

/**
 * cycle (何サイクル目か、0始まり) を渡すと `<a b>` の交互要素がサイクルごとに
 * 正しく切り替わる。省略時は 0 固定 (既存呼び出し元との後方互換用)。
 */
export function flattenPattern(pattern: Pattern, cycle = 0): FlatHit[] {
  return flattenNodes(pattern, 0, 1, cycle);
}

function flattenNodes(nodes: PatternNode[], start: number, duration: number, cycle: number): FlatHit[] {
  if (nodes.length === 0) return [];
  const slice = duration / nodes.length;
  const hits: FlatHit[] = [];
  nodes.forEach((node, i) => {
    const slotStart = start + i * slice;
    hits.push(...flattenNode(node, slotStart, slice, cycle));
  });
  return hits;
}

function flattenNode(node: PatternNode, start: number, duration: number, cycle: number): FlatHit[] {
  switch (node.type) {
    case "rest":
      return [];
    case "hit":
      return [{ start, duration, label: node.label }];
    case "group":
      return flattenNodes(node.children, start, duration, cycle);
    case "alt": {
      const index = ((cycle % node.options.length) + node.options.length) % node.options.length;
      return flattenNode(node.options[index], start, duration, cycle);
    }
  }
}

/** パターン中のトップレベルのステップ数 (ステップパッド表示に使う)。 */
export function topLevelStepCount(pattern: Pattern): number {
  return pattern.length;
}
