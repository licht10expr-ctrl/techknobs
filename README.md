# TECHNO KNOBS

TidalCycles 風のミニ記法と、つまみ操作だけで遊べるブラウザ製テクノシンセです。
音はすべて Web Audio API でその場合成しており、サンプル音源は一切使いません。
バックエンドなし・静的ファイルのみで動作します。スケール演奏とスピーカーを
繋いでの簡易ライブ (DOMMUNE の Algorave 配信のような即興演奏) にも対応しています。

A browser-based techno synth you play entirely with on-screen knobs, inspired by
TidalCycles' short pattern notation. Every sound is synthesized live via the Web
Audio API — no samples, no backend, just static files. It also supports
scale-locked melodies and a lightweight "plug in a speaker and improvise" live
performance mode.

---

## 日本語

### 遊び方

1. 依存をインストールして開発サーバーを起動します。

   ```bash
   npm install
   npm run dev
   ```

   表示された URL (例: `http://localhost:5173`) をブラウザ (PC・スマホ両対応) で開きます。

2. 画面上部の **▶ 再生** を1回タップ/クリックすると、BPM128前後の5パート
   (キック / ハット・ノイズ / アシッドベース / ノイズテクスチャ / メロディ・アルペジオ)
   のテクノループがすぐに鳴り始めます。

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
| `<5 3>` | `<...>` で囲むと、1サイクルごとに中身を順番に切り替える (1周目は5、2周目は3、3周目はまた5…) |

例:

- `bd*4` → 四つ打ちキック
- `~ hh ~ hh ~ hh ~ hh` → オフビートのハイハット
- `[x ~ x x] ~ x ~ x ~` → シンコペーションしたアシッドベースライン
- `0 2 4 ~ 7 <5 3>` → メロディパートでのスケール度数パターン (後述)

パターン欄は入力のたびにパースされ、文法エラーの間は欄が赤く表示されて
直前の有効なパターンのまま鳴り続けます (タイプ中に音が壊れません)。
各パートの **ランダム** ボタンでそのパート風のランダムパターンを生成できます。
ステップパッドのマス目をタップしても、そのステップだけ on/off を切り替えられます。

### スケール演奏 (メロディ/アルペジオパート)

「メロディ/アルペジオ」パートと「アシッドベース」パートは、画面上部の
**キー / スケール** パネルで選んだルート音・スケール・オクターブに自動で追従します。

- メロディパートのパターン欄には、音名ではなく**スケール度数 (整数)** を書きます。
  `0` がルート音、`1` はスケール内の次の音、`7`(メジャー/マイナーなら1オクターブ上)
  のように、**どんな整数を書いても必ず選んだスケール内の音に変換される**ので、
  音楽知識がなくても「間違った音」が鳴ることはありません。負の数 (`-2` など) も
  使えます。
- 対応スケール: メジャー、ナチュラルマイナー、ドリアン、フリジアン、
  マイナーペンタトニック、メジャーペンタトニック、ハーモニックマイナー。
- **アルペジエーター**: メロディパートの「アルペジエーター」行で ON にすると、
  1つのヒットをさらに「レート」個の粒に分割し、「アップ/ダウン/アップダウン/
  ランダム」の順序で「オクターブ幅」ぶんの高さに広げて鳴らします (常にスケール内)。
- 「メロディ生成」ボタンでスケール内のランダムウォークによるフレーズを自動生成します。
- アシッドベースは度数パターンこそ持ちませんが、ルート音の高さ自体がキーに
  追従するので、キーを変えるとベースも一緒に転調します。

### 簡易ライブのやり方 (スピーカー接続)

DOMMUNE の Algorave 配信のような、その場でコードならぬつまみ・パターン・鍵盤を
操作して演奏する即興ライブ向けの機能です。

1. **スピーカーを繋ぐ**: PC/スマホに Bluetooth スピーカーや有線スピーカー、
   オーディオインターフェースを接続します。
2. マスターパネルの **出力デバイス更新** を押すと、接続されている出力デバイスの
   一覧がプルダウンに表示されます (`AudioContext.setSinkId` に対応したブラウザのみ。
   未対応のブラウザでは「対応していません」という説明文が表示され、
   その場合は OS 側で既定の出力デバイスを切り替えてください)。
3. **ライブモード** ボタンでつまみ・鍵盤・再生ボタンが大きく表示され
   (対応ブラウザでは全画面表示も試みます)、指での操作がしやすくなります。
4. 画面下の **ライブ鍵盤** (スケール度数を2オクターブ分並べたパッド) か、
   PC キーボードでその場でメロディを弾けます。**クオンタイズ** を ON にしておくと、
   手で弾いたタイミングが次の16分音符にそろうので、ループが流れていても
   リズムがズレて聞こえません (OFF のときは弾いた瞬間にそのまま発音します)。
5. 各パートの **M**(ミュート) / **S**(ソロ) ボタンで、その場でパートの抜き差しが
   できます。ソロが1つでも ON のパートがあると、それ以外は自動的に聞こえなくなります。
6. マスターには常時オンのリミッター(コンプレッサー)がかかっているので、
   ノブを上げすぎてもスピーカーや耳を痛めにくいよう保護されています。

#### キーボードショートカット

(入力欄にフォーカスしているときは無効になります)

| キー | 動作 |
|---|---|
| `Space` | 再生 / 停止 |
| `A S D F G H J K L ;` | ライブ鍵盤 (下段オクターブ、スケール度数 0〜9) |
| `Q W E R T Y U I O P` | ライブ鍵盤 (上段オクターブ、スケール度数 10〜19) |
| `Z` / `X` | ライブ演奏のオクターブを下げる / 上げる |
| `1`〜`5` | キック/ハット/ベース/ノイズ/メロディのミュート切り替え |
| `Shift` + `1`〜`5` | 同上パートのソロ切り替え |

### データ構造とスケジューラ

- `src/pattern/pattern.ts` — ミニ記法のパーサーと、`PatternNode`
  (`rest` / `hit` / `group` / `alt`) というシンプルな木構造。`flattenPattern` で
  1サイクル (0〜1) の中の絶対位置付きヒット列に展開します (`alt` はサイクル番号を
  渡すとその周に応じた選択肢を選びます)。
- `src/music/scale.ts` — スケール定義と、スケール度数→MIDI→周波数の変換
  (`degreeToMidi` がスケールスナップの実体で、どんな整数を渡しても必ずそのキー/
  スケール内の音に変換されます)。
- `src/music/arpeggiator.ts` — アルペジオの順序生成 (`arpOctaveSequence`) と、
  1ヒットを複数の粒に展開する `expandArpeggio`。
- `src/audio/scheduler.ts` — `scheduleCycle` という純粋関数が、パターン・
  BPM・スウィングから1サイクル分のヒットを絶対時刻 (`AudioContext.currentTime`
  系) で計算します。`LookaheadScheduler` がこれを一定間隔 (`setInterval`) で
  未来に向かって先読みし、オーディオのタイミング自体は `AudioContext` の
  絶対時刻に基づいて予約されるので、JS のタイマーのジッタがあっても音のリズムは
  ズレません ("A Tale of Two Clocks" 方式)。ライブ鍵盤のクオンタイズも、
  この先読みスケジューラと同じ絶対時刻の基準点を使って次の16分音符を計算するので
  ズレません。
- `src/audio/synth.ts` — キック/ハット/ベース/ノイズ/メロディの発音関数。すべて
  `OscillatorNode` / `AudioBufferSourceNode` (ホワイトノイズ) + `BiquadFilterNode`
  + `GainNode` のエンベロープで合成しています。
- `src/audio/engine.ts` — `AudioContext` のグラフ構築 (マスターフィルター、
  ディレイ、合成リバーブ、常時オンのリミッター) とスケジューラの駆動、ノブの値を
  AudioParam に即時反映する処理、ライブノートの量子化再生、出力デバイス切り替えを
  担当します。`latencyHint: "interactive"` で低遅延寄りに初期化します。
- `src/state/store.ts` — パート・マスター・キー・ライブ状態 (ミュート/ソロ/
  クオンタイズ等) を持つ最小限の pub/sub ストア。

### テスト

スケジューラは実際の `AudioContext` を使わず、時刻を手動で進める疑似クロックで
ヘッドレステストしています (`test/scheduler.test.ts`)。setInterval 呼び出しの
タイミングがバラついても (ジッタをわざと再現しています)、各ヒットの絶対時刻が
ズレないことを検証します。パターンのパース・展開は `test/pattern.test.ts`、
スケールスナップ (度数→MIDI変換) は `test/scale.test.ts`、アルペジオの順序生成は
`test/arpeggiator.test.ts` で確認しています。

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

- 音源はすべて単一のオシレーター/ノイズバッファ合成のみで、各パートは単音です
  (ベース/メロディも和音ではなく常に1音)。
- BPM の変更は現在再生中のサイクル (1小節) の途中では反映されず、次のサイクルの
  頭から反映されます。
- ステップパッドは各パートのトップレベルのステップのみを on/off 切り替えます。
  `bd*4` のような連打トークンをパッドでタップすると、そのステップ全体がレストに
  戻ります (内部の連打数を個別には編集できません。パターン欄のテキスト編集で
  調整してください)。
- 出力デバイス切り替え (`setSinkId`) は対応ブラウザが限られる実験的な API です。
  未対応環境では自動的に説明文を表示し、OS 側の出力切り替えにフォールバックします。
- 出力デバイスの名称 (ラベル) はブラウザや権限の状態によっては空になることがあります
  (その場合「出力デバイス N」のように連番で表示されます)。

---

## English

### Quick start

```bash
npm install
npm run dev
```

Open the printed URL in any desktop or mobile browser. Tap/click **▶ 再生 (Play)**
once and a ~128 BPM, 5-part techno loop (kick / hat-noise / acid bass / noise
texture / melody-arpeggio) starts immediately. Every knob, pattern box, and step
pad can be touched while the loop keeps playing — changes land on the next
lookahead window without breaking the groove.

### Mini-notation

Each part's pattern box uses a small subset of TidalCycles notation:

| Token | Meaning |
|---|---|
| `~` | rest |
| `bd`, `hh`, `x`, ... | a hit (any name works — it just labels the hit; the part's own synthesized sound plays) |
| `bd*4` | subdivide this one step slot into 4 equal hits |
| `[x ~ x x]` | bracket groups subdivide a step slot into N equal sub-slots; groups can nest |
| `<5 3>` | angle-bracket groups alternate their contents once per cycle (cycle 1 plays 5, cycle 2 plays 3, cycle 3 plays 5 again, ...) |

Examples: `bd*4` (four-on-the-floor kick), `~ hh ~ hh ~ hh ~ hh` (offbeat hats),
`[x ~ x x] ~ x ~ x ~` (syncopated acid line), `0 2 4 ~ 7 <5 3>` (a melody part
scale-degree pattern, see below).

Typing an invalid pattern highlights the box in red and keeps playing the last
valid pattern — it never breaks the audio mid-edit. Each part also has a
**ランダム (Randomize)** button, and tapping a step-pad cell toggles that single
step between hit/rest.

### Scale-locked melody

The melody/arpeggio part and the acid bass part both follow the root/scale/
octave chosen in the **キー / スケール (Key / Scale)** panel.

- The melody part's pattern box takes **integer scale degrees** instead of note
  names: `0` is the root, `1` the next scale tone, `7` roughly an octave up for
  7-note scales, and so on. **Any integer always maps to a note inside the
  chosen scale**, so there is no way to play a "wrong" note even with zero music
  theory knowledge. Negative degrees (e.g. `-2`) work too.
- Supported scales: major, natural minor, dorian, phrygian, minor pentatonic,
  major pentatonic, harmonic minor.
- **Arpeggiator**: turn it on per the melody part's "アルペジエーター" row to
  split each hit into several grains (the "レート/rate" knob), spread across
  an octave range in up/down/up-down/random order — always scale-safe.
- The "メロディ生成 (Generate melody)" button creates a random-walk phrase
  within the current scale.
- The acid bass doesn't take a degree pattern, but its root pitch transposes
  with the key, so it always stays in tune with the melody.

### Live performance mode (plug in a speaker)

Built for the kind of off-the-cuff, Algorave-style performance where you tweak
knobs/patterns/keyboard live instead of playing back a pre-made track.

1. **Plug in a speaker** — Bluetooth or wired speaker, or an audio interface.
2. Click **出力デバイス更新 (Refresh output devices)** in the master panel to
   populate a dropdown of connected output devices (requires a browser that
   supports `AudioContext.setSinkId`; unsupported browsers show an explanatory
   fallback message instead — use your OS's default output switcher there).
3. **ライブモード (Live mode)** enlarges the knobs, keyboard, and transport
   button (and attempts fullscreen where supported) for easier touch control.
4. Play melodies on the **ライブ鍵盤 (on-screen keyboard)** — two octaves of
   scale degrees in a single row — or your PC keyboard. Turn on **クオンタイズ
   (Quantize)** so notes you play by hand snap to the next 16th note instead of
   drifting against the running loop (turn it off to play completely free-time).
5. Each part has **M**(mute) / **S**(solo) buttons for on-the-fly arranging.
   If any part is soloed, every non-soloed part is silenced.
6. The master bus always runs through a limiter/compressor, so cranking knobs
   won't suddenly blast your speakers or ears.

#### Keyboard shortcuts

(disabled while a text input/select is focused)

| Key | Action |
|---|---|
| `Space` | Play / stop |
| `A S D F G H J K L ;` | Live keyboard, lower octave (scale degrees 0–9) |
| `Q W E R T Y U I O P` | Live keyboard, upper octave (scale degrees 10–19) |
| `Z` / `X` | Shift live-performance octave down / up |
| `1`–`5` | Toggle mute for kick / hat / bass / noise / melody |
| `Shift` + `1`–`5` | Toggle solo for the same parts |

### Data model & scheduler

- `src/pattern/pattern.ts` — the mini-notation parser and a tiny tree type,
  `PatternNode` (`rest` / `hit` / `group` / `alt`). `flattenPattern` expands it
  into a flat list of hits positioned at fractional offsets (0..1) within one
  cycle (pass a cycle number to resolve `alt` alternation correctly).
- `src/music/scale.ts` — scale definitions and degree → MIDI → frequency
  conversion (`degreeToMidi` is the actual "scale snap": any integer always
  maps to a note inside the chosen key/scale).
- `src/music/arpeggiator.ts` — arpeggio order generation (`arpOctaveSequence`)
  and `expandArpeggio`, which splits one hit into multiple grains.
- `src/audio/scheduler.ts` — `scheduleCycle` is a pure function that turns a
  pattern + BPM + swing into absolute `AudioContext.currentTime`-based hit
  timestamps for one cycle. `LookaheadScheduler` drives this ahead of real time
  on a `setInterval`, following the classic "A Tale of Two Clocks" pattern —
  because playback timing is always scheduled against the Web Audio clock
  itself, jitter in the JS timer never causes audible drift. Live-keyboard
  quantization reuses this same absolute-time anchor to find the next 16th
  note, so it never drifts either.
- `src/audio/synth.ts` — synthesis for kick / hat / bass / noise / melody, all
  built from `OscillatorNode` / white-noise `AudioBufferSourceNode`,
  `BiquadFilterNode`, and `GainNode` envelopes.
- `src/audio/engine.ts` — builds the `AudioContext` graph (master filter,
  delay, a synthesized reverb impulse, an always-on limiter), drives the
  scheduler, applies knob values to `AudioParam`s live, plays quantized live
  notes, and switches output devices. Initialized with
  `latencyHint: "interactive"` for lower latency.
- `src/state/store.ts` — a minimal pub/sub store holding part/master/key
  params and live-performance state (mute/solo, quantize, etc).

### Tests

The scheduler is tested headlessly with a mocked clock instead of a real
`AudioContext` (`test/scheduler.test.ts`) — it feeds `tick()` a deliberately
jittery sequence of timestamps and asserts every hit still lands at the exact
expected absolute time. Pattern parsing/flattening is covered in
`test/pattern.test.ts`, scale snapping (degree → MIDI) in `test/scale.test.ts`,
and arpeggio ordering in `test/arpeggiator.test.ts`.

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

- Each part is monophonic, single-oscillator/noise synthesis — bass and melody
  only ever play one note at a time (no chords).
- BPM changes take effect at the start of the next cycle (bar), not mid-cycle.
- The step pad only toggles top-level steps on/off; tapping a cell that holds a
  repeat token like `bd*4` collapses it back to a single hit/rest. Edit the
  pattern text directly to fine-tune subdivisions.
- Output device switching (`setSinkId`) is an experimental API with limited
  browser support; unsupported browsers show a fallback message and you should
  switch the default output device at the OS level instead.
- Output device labels may be blank depending on the browser/permission state
  (shown as a generic "出力デバイス N" in that case).
