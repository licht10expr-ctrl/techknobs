# TECHNO KNOBS

TidalCycles 風のミニ記法と、つまみ操作だけで遊べるブラウザ製テクノシンセです。
音はすべて Web Audio API でその場合成しており、サンプル音源は一切使いません。
バックエンドなし・静的ファイルのみで動作します。

A browser-based techno synth you play entirely with on-screen knobs, inspired by
TidalCycles' short pattern notation. Every sound is synthesized live via the Web
Audio API — no samples, no backend, just static files.

---

## 日本語

### 遊び方

1. 依存をインストールして開発サーバーを起動します。

   ```bash
   npm install
   npm run dev
   ```

   表示された URL (例: `http://localhost:5173`) をブラウザ (PC・スマホ両対応) で開きます。

2. 画面上部の **▶ 再生** を1回タップ/クリックすると、BPM128前後の4パート
   (キック / ハット・ノイズ / アシッドベース / ノイズテクスチャ) のテクノループが
   すぐに鳴り始めます。

3. 各パートのつまみ (音量・カットオフ・レゾナンス・ディケイ・密度・send) や
   パターン欄、ステップパッドをループを止めずに操作できます。すべての変更は
   次の先読みウィンドウ内で即座に反映されます。

### ミニ記法 (パターンの書き方)

各パートのパターン欄には、TidalCycles を単純化した以下の記法が使えます。

| 記法 | 意味 |
|---|---|
| `~` | レスト (休符) |
| `bd` などの英数字 | ヒット (1回発音。名前自体はラベルとして表示されるだけで、そのパートの音が鳴ります) |
| `bd*4` | 1ステップ枠を4等分し、すべてヒットさせる (連打) |
| `[x ~ x x]` | `[...]` で囲むと、その1ステップ枠をさらに要素数で均等分割する (入れ子可) |

例:

- `bd*4` → 四つ打ちキック
- `~ hh ~ hh ~ hh ~ hh` → オフビートのハイハット
- `[x ~ x x] ~ x ~ x ~` → シンコペーションしたアシッドベースライン

パターン欄は入力のたびにパースされ、文法エラーの間は欄が赤く表示されて
直前の有効なパターンのまま鳴り続けます (タイプ中に音が壊れません)。
各パートの **ランダム** ボタンでそのパート風のランダムパターンを生成できます。
ステップパッドのマス目をタップしても、そのステップだけ on/off を切り替えられます。

### データ構造とスケジューラ

- `src/pattern/pattern.ts` — ミニ記法のパーサーと、`PatternNode`
  (`rest` / `hit` / `group`) というシンプルな木構造。`flattenPattern` で
  1サイクル (0〜1) の中の絶対位置付きヒット列に展開します。
- `src/audio/scheduler.ts` — `scheduleCycle` という純粋関数が、パターン・
  BPM・スウィングから1サイクル分のヒットを絶対時刻 (`AudioContext.currentTime`
  系) で計算します。`LookaheadScheduler` がこれを一定間隔 (`setInterval`) で
  未来に向かって先読みし、オーディオのタイミング自体は `AudioContext` の
  絶対時刻に基づいて予約されるので、JS のタイマーのジッタがあっても音のリズムは
  ズレません ("A Tale of Two Clocks" 方式)。
- `src/audio/synth.ts` — キック/ハット/ベース/ノイズの発音関数。すべて
  `OscillatorNode` / `AudioBufferSourceNode` (ホワイトノイズ) + `BiquadFilterNode`
  + `GainNode` のエンベロープで合成しています。
- `src/audio/engine.ts` — `AudioContext` のグラフ構築 (マスターフィルター、
  ディレイ、合成リバーブ) とスケジューラの駆動、ノブの値を AudioParam に
  即時反映する処理を担当します。
- `src/state/store.ts` — パートとマスターのパラメータ・パターン文字列を持つ
  最小限の pub/sub ストア。

### テスト

スケジューラは実際の `AudioContext` を使わず、時刻を手動で進める疑似クロックで
ヘッドレステストしています (`test/scheduler.test.ts`)。setInterval 呼び出しの
タイミングがバラついても (ジッタをわざと再現しています)、各ヒットの絶対時刻が
ズレないことを検証します。パターンのパース・展開は `test/pattern.test.ts` で
確認しています。

```bash
npm test
```

### ビルド

```bash
npm run build
```

`dist/` に静的ファイルが出力されます。`vite.config.ts` で `base: "./"` を
指定しているため、相対パスのまま GitHub Pages / Netlify / Cloudflare Pages
は勿論、`dist/index.html` をローカルで直接ダブルクリックして開く用途にも
対応しています (一部ブラウザではローカルサーバー経由を推奨。`npm run preview` で
確認できます)。

### 既知の制限

- 音源はすべて単一のオシレーター/ノイズバッファ合成のみで、各パートは単音
  (ベースは固定ピッチ) です。和音やマルチピッチのシーケンスには対応していません。
- BPM の変更は現在再生中のサイクル (1小節) の途中では反映されず、次のサイクルの
  頭から反映されます。
- ステップパッドは各パートのトップレベルのステップのみを on/off 切り替えます。
  `bd*4` のような連打トークンをパッドでタップすると、そのステップ全体がレストに
  戻ります (内部の連打数を個別には編集できません。パターン欄のテキスト編集で
  調整してください)。

---

## English

### Quick start

```bash
npm install
npm run dev
```

Open the printed URL in any desktop or mobile browser. Tap/click **▶ 再生 (Play)**
once and a ~128 BPM, 4-part techno loop (kick / hat-noise / acid bass / noise
texture) starts immediately. Every knob, pattern box, and step pad can be
touched while the loop keeps playing — changes land on the next lookahead
window without breaking the groove.

### Mini-notation

Each part's pattern box uses a small subset of TidalCycles notation:

| Token | Meaning |
|---|---|
| `~` | rest |
| `bd`, `hh`, `x`, ... | a hit (any name works — it just labels the hit; the part's own synthesized sound plays) |
| `bd*4` | subdivide this one step slot into 4 equal hits |
| `[x ~ x x]` | bracket groups subdivide a step slot into N equal sub-slots; groups can nest |

Examples: `bd*4` (four-on-the-floor kick), `~ hh ~ hh ~ hh ~ hh` (offbeat hats),
`[x ~ x x] ~ x ~ x ~` (syncopated acid line).

Typing an invalid pattern highlights the box in red and keeps playing the last
valid pattern — it never breaks the audio mid-edit. Each part also has a
**ランダム (Randomize)** button, and tapping a step-pad cell toggles that single
step between hit/rest.

### Data model & scheduler

- `src/pattern/pattern.ts` — the mini-notation parser and a tiny tree type,
  `PatternNode` (`rest` / `hit` / `group`). `flattenPattern` expands it into a
  flat list of hits positioned at fractional offsets (0..1) within one cycle.
- `src/audio/scheduler.ts` — `scheduleCycle` is a pure function that turns a
  pattern + BPM + swing into absolute `AudioContext.currentTime`-based hit
  timestamps for one cycle. `LookaheadScheduler` drives this ahead of real time
  on a `setInterval`, following the classic "A Tale of Two Clocks" pattern —
  because playback timing is always scheduled against the Web Audio clock
  itself, jitter in the JS timer never causes audible drift.
- `src/audio/synth.ts` — synthesis for kick / hat / bass / noise, all built from
  `OscillatorNode` / white-noise `AudioBufferSourceNode`, `BiquadFilterNode`,
  and `GainNode` envelopes.
- `src/audio/engine.ts` — builds the `AudioContext` graph (master filter,
  delay, a synthesized reverb impulse), drives the scheduler, and applies knob
  values to `AudioParam`s live.
- `src/state/store.ts` — a minimal pub/sub store holding part/master params and
  pattern text.

### Tests

The scheduler is tested headlessly with a mocked clock instead of a real
`AudioContext` (`test/scheduler.test.ts`) — it feeds `tick()` a deliberately
jittery sequence of timestamps and asserts every hit still lands at the exact
expected absolute time. Pattern parsing/flattening is covered in
`test/pattern.test.ts`.

```bash
npm test
```

### Build

```bash
npm run build
```

Outputs static files to `dist/`. `vite.config.ts` sets `base: "./"` so the
build works with relative paths on GitHub Pages, Netlify, Cloudflare Pages, or
opened locally (`npm run preview` to check, since some browsers restrict
`file://` modules).

### Known limitations

- Each part is monophonic, single-oscillator/noise synthesis (bass is a fixed
  pitch) — no chords or multi-pitch sequencing.
- BPM changes take effect at the start of the next cycle (bar), not mid-cycle.
- The step pad only toggles top-level steps on/off; tapping a cell that holds a
  repeat token like `bd*4` collapses it back to a single hit/rest. Edit the
  pattern text directly to fine-tune subdivisions.
