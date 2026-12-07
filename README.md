# TECHKNOBS (テックノブズ)

**tech**(テック) + **techno**(テクノ) + **knobs**(つまみ) のもじりで
「テックノブズ / TECHKNOBS」。TidalCycles 風のミニ記法と、つまみ操作だけで
遊べるブラウザ製テクノシンセです。音はすべて Web Audio API でその場合成して
おり、サンプル音源は一切使いません。バックエンドなし・静的ファイルのみで
動作します。スケール演奏とスピーカーを繋いでの簡易ライブ (DOMMUNE の
Algorave 配信のような即興演奏) にも対応しています。

公開版 (GitHub Pages): https://licht10expr-ctrl.github.io/techknobs/

**TECHKNOBS** — a pun on **tech** + **techno** + **knobs**. A browser-based
techno synth you play entirely with on-screen knobs, inspired by TidalCycles'
short pattern notation. Every sound is synthesized live via the Web Audio
API — no samples, no backend, just static files. It also supports
scale-locked melodies and a lightweight "plug in a speaker and improvise" live
performance mode.

Live demo (GitHub Pages): https://licht10expr-ctrl.github.io/techknobs/

---

## 日本語

### 遊び方

1. 依存をインストールして開発サーバーを起動します。

   ```bash
   npm install
   npm run dev
   ```

   表示された URL (例: `http://localhost:5173`) をブラウザ (PC・スマホ両対応) で開きます。

2. 画面上部の **▶ 再生** を1回タップ/クリックすると、BPM128前後の6パート
   (キック / ハット・ノイズ / アシッドベース / ノイズテクスチャ / メロディ・アルペジオ /
   ブレイクビート) のテクノループがすぐに鳴り始めます。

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

### ブレイクコア/Algorave風の変換 (every・chop・scramble・jux・degrade・irand)

`docs/style-reference.md` にまとめた、ブレイクコア/Algorave 系ライブコーディングの
演奏スタイル分析 (DOMMUNE の Algorave 配信の雰囲気をもとにした、AI による様式の
近似。**実際の画面上のコードは見えていない前提の推測**であることに注意) を参考に、
以下の変換を追加しました。どのパートにも共通の「変換」行でつまみ/トグルから操作でき、
パターン欄の2行目にミニ記法として直接書くこともできます (後述)。

- **ブレイクビートパート**: キック/スネア/ハットをすべて合成したドラムブレイクを
  持つ6つ目のパート。既定パターンは `k h s h k h s h`。
- **チョップ (chop)**: 1〜32。各ヒットをその場で N 等分の連打に細断します
  (参考資料の `chop 16`〜`32` に相当)。
- **スクランブル (scramble)**: 0(オフ)〜16。サイクルを N 等分の窓に分け、
  毎サイクルその窓の中身をランダムに入れ替えます。
- **every**: 「周期」サイクルごとに「変換」(倍速 fast2 / 逆再生 rev / 細断 chop16)
  を適用します (参考資料の `every 4 (fast 2)` 等に相当)。
- **jux (ステレオ拡張)**: ON にすると、左チャンネルに元のパターン、
  右チャンネルに逆再生 (rev) したパターンを同時に鳴らします (`jux rev` 相当)。
- **cutoff LFO**: カットオフを sine 波で周期的に揺らします (既定レンジは
  参考資料と同じ 800〜10000Hz 付近、「LFO幅」つまみで揺れ幅を調整)。
- **母音フォルマント (メロディ専用)**: 「あ/え/い/お」を選ぶと、通常のローパス
  フィルタの代わりに2バンドパスの簡易フォルマントフィルタがかかります
  (`# vowel "a e i o"` 相当)。
- **irand (メロディ専用)**: ON にすると、書いた度数パターンの代わりに毎回
  「irand幅」の範囲でランダムな度数を選びます。度数ベースなので、
  どれだけランダムでも必ず現在のスケール内の音になります。
- **density/degrade**: 既存の「密度」つまみがそのまま Tidal の `degradeBy`
  と同じ役割です (値が低いほどヒットが間引かれます)。

#### ライブコード風のミニ記法 (パターン欄2行目)

各パートのパターン欄は2行入力できます。1行目はこれまでどおりのヒット/度数
パターン、2行目に変換のディレクティブをスペース区切りで書けます。

```
0 2 4 ~ 7 <5 3>
every 4 fast2 chop 16 scramble 8 jux irand 8 degrade 0.2
```

入力しただけでは音は変わらず、**「評価」ボタンか Ctrl+Enter (スマホでは外付け
キーボードか評価ボタン)** を押して初めて反映されます。記法が誤っている場合は
日本語のエラーメッセージが出ますが、再生中の音は止まらず直前の状態のまま鳴り
続けます。つまみを動かすと、この2行目の表示も自動的に追従します (テキスト欄に
フォーカスしていない間のみ)。

ディレクティブのキーワード一覧: `every N`(N周期ごとに適用), `fast2` / `rev` /
`chop16`(every の中身), `chop N`, `scramble N`, `jux`, `irand N`,
`degrade 0..1`(density つまみに変換)。

### ビルドアップ・マクロ

マスターパネルの **ビルドアップ** つまみ (0〜100%) を1つ動かすだけで、
「疎なイントロ→展開→密なクライマックス」の構成を大まかに再現できます。
マスターフィルターの開き具合、ブレイクパートの密度/チョップ/スクランブル/every、
メロディの jux、ハット/メロディの send 量などをまとめて補間します。
もちろん個別のつまみでさらに微調整できます。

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

### スマホ (Android) でのライブコーディング

最終的な目標である「スマホで手軽にライブコーディング」に向けて、以下に対応しています。

- **モバイルファースト+レスポンシブ**: 縦向き・横向きどちらでも、パート数に応じて
  自動で列数が変わるレイアウトです。つまみ・ステップパッド・ミュート/ソロボタンは
  指で押しやすい大きさ(最低 36px 角)にしています。
- **つまみのタッチ操作**: Pointer Events + `touch-action: none` (つまみ本体)で、
  縦ドラッグ中にページがスクロールしてしまう干渉を防いでいます。ライブ鍵盤など
  タップだけのパーツは `touch-action: manipulation` でダブルタップズームだけを防止。
- **ライブコード評価欄**: 上述のパターン欄は2行の `<textarea>` + 「評価」ボタンです。
  スマホのソフトキーボードで入力し、ボタンタップ (または外付けキーボードの
  Ctrl+Enter) で反映できます。エラーは日本語でその場に表示され、再生中の音は
  止まりません。
- **PWA 化**: `manifest.webmanifest` (ホーム画面追加用)、`sw.js` (Service Worker
  によるオフラインキャッシュ)、アイコン (favicon 用 `icon.svg` + 自動生成される
  PNG/maskable アイコン) を同梱しています。スマホの Chrome で開いて
  「ホーム画面に追加」すると、ネイティブアプリ風に全画面起動できます
  (`base: "./"` のままなので、サブパス配信でも相対パスで動作)。
- **再生継続のための配慮**: 初回のタップ/クリックで `AudioContext` を resume
  します。再生中はできるブラウザでは Screen Wake Lock を取得して画面ロックを防ぎ、
  アプリをバックグラウンドに回して戻ってきたとき (`visibilitychange`) に
  `AudioContext` の再開と Wake Lock の再取得を自動で行います。
- **Capacitor 対応構成**: Node 専用 API は一切使わず (`src/` 以下はすべて
  ブラウザ標準の Web API のみ)、ビルド成果物は静的ファイルのみなので、
  [Capacitor](https://capacitorjs.com/) でそのまま Android アプリ (APK) に
  ラップできます。具体的なビルド手順は次の節を参照してください。
  - アイコンは `scripts/generate-icons.cjs` (追加の npm 依存なし、Node 標準の
    zlib/fs のみで PNG を自前生成) で `icon-192.png` / `icon-512.png` /
    `icon-maskable-192.png` / `icon-maskable-512.png` を生成し、
    `public/manifest.webmanifest` にも通常用途(any)と Android の
    アダプティブアイコン用途(maskable, 安全領域に収めたデザイン)の両方を
    登録済みです。`npm run build` のたびに (`npm run icons` 経由で)
    自動的に再生成されるので、手動実行は不要です。favicon 用に
    `public/icons/icon.svg` も残しています。
  - `AudioContext.setSinkId` は WebView 内では未対応の可能性が高く、その場合は
    既存のフォールバック表示がそのまま効きます (実装変更は不要)。

### Android アプリ (APK) のビルドとインストール

PWA に加えて、[Capacitor](https://capacitorjs.com/) 9 で `dist/` 一式を
そのまま端末内に同梱した、オフラインで動く Android アプリ (デバッグ版 APK)
としてビルドできます。`android/` ディレクトリは本リポジトリに含まれています
(`npx cap add android` 済み)。

#### 必要環境

- Node.js 24 以上
- JDK 21
- Android SDK (compileSdk / targetSdk ともに **37**、Android SDK Platform 37。
  Android Studio を
  入れるのが簡単ですが、コマンドラインツールのみでも可)
- `android/local.properties` に Android SDK のパスを `sdk.dir=/path/to/sdk`
  の形で指定する必要があります (このファイルは `.gitignore` 対象で
  リポジトリには含まれません。各自の環境で作成してください。Android Studio で
  一度プロジェクトを開けば自動生成されます)。

#### セットアップ

```bash
npm install
```

`@capacitor/core` / `@capacitor/cli` / `@capacitor/android` (いずれも 9.1.0)
が入ります。`android/` が存在しない状態からやり直す場合は、この後
`npx cap add android` → `npm run android:icons` の順に実行してください
(`cap add android` は `android/` が存在しない状態でのみ実行できます)。

アイコン/スプラッシュ画面は `npm run android:icons`
(`scripts/generate-android-icons.cjs`、追加 npm 依存なし) で
`android/app/src/main/res/` 配下に生成しています。

- **ランチャーアイコン**: `mipmap-*/` にレガシー `ic_launcher`/`ic_launcher_round`
  と、Android 8+ 向けのアダプティブアイコン `ic_launcher_foreground`/
  `ic_launcher_background` (`mipmap-anydpi-v26/ic_launcher.xml` が参照)。
- **スプラッシュ画面**: Capacitor の既定 (白背景+青ロゴ) の代わりに、アプリの
  暗い背景色 (`#15161b`) 全面+中央にノブのアイコンを配置したデザインに
  差し替え済みです (`drawable/splash.png`、`drawable-port-*/splash.png`、
  `drawable-land-*/splash.png` の全密度)。
- アイコン/スプラッシュを再生成したい場合は `npm run android:icons` を
  再実行してください (`android/app/src/main/res/` の既存ファイルを
  上書きします)。

これらはすでにリポジトリに反映済みなので、**通常は手動での調整は不要**です
(以下は参考: 何が・なぜそうなっているかの説明)。

- **WebView の自動再生制限**: Capacitor 9 は `Bridge.java` 内で
  `WebSettings.setMediaPlaybackRequiresUserGesture(false)` を標準で呼んでいるため、
  `MainActivity` を独自に書き換える必要はありません。アプリ内の最初のタップで
  `AudioContext.resume()` する既存の Web 側の設計と合わせて、音声再生は
  問題なく動作します。
- **画面の向き**: `AndroidManifest.xml` の `<activity>` タグに
  `android:screenOrientation` は指定していません (縦横どちらでも起動・回転
  できます)。ソフトキーボード表示時にライブコード評価欄が隠れないよう
  `android:windowSoftInputMode="adjustResize"` を指定済みです。
- **ステータスバー/ナビゲーションバー**: `MainActivity` は
  `EdgeToEdge.enable(this)` (AndroidX の edge-to-edge API) を呼んでおり、
  システムバーは透過してコンテンツがその裏まで描画されます。
  `res/values/styles.xml` でバーのアイコンを明るい色 (`windowLightStatusBar`/
  `windowLightNavigationBar` を `false`) にし、万一 edge-to-edge が効かない
  環境向けのフォールバックとして `statusBarColor`/`navigationBarColor` も
  透過に設定しています。Web 側 (`src/styles.css`) でも `#app` に
  `env(safe-area-inset-*)` ぶんの余白を追加しているので、ノッチや
  ステータスバーの裏にヘッダーやつまみが隠れません。
- 使われていなかった Android Studio既定のランチャーアイコン素材
  (`drawable/ic_launcher_background.xml` 等、水色グリッド+ロボットのベクター画像)
  は削除済みです (`mipmap-anydpi-v26/ic_launcher.xml` は実際には
  `@mipmap/ic_launcher_foreground`/`ic_launcher_background` の PNG を
  参照しているため、未参照と確認した上で削除しました)。

#### ビルド

```bash
npm run android:build
```

これは `npm run build` (Web アプリのビルド) → `npx cap sync android`
(`dist/` を `android/app/src/main/assets/public/` へコピーし、Capacitor
プラグインを同期) → `cd android && ./gradlew assembleDebug` を順に実行します。
2回目以降、Web 側だけ更新したい場合は `npm run android:sync` だけでも
`dist/` が同期されます (Gradle ビルドまでは行いません)。

ビルドが成功すると、APK は次の場所に出力されます。

```
android/app/build/outputs/apk/debug/app-debug.apk
```

#### スマホへのインストール

- **USB デバッグ経由**: スマホの開発者向けオプションで USB デバッグを
  有効にして PC と接続し、`adb install -r android/app/build/outputs/apk/debug/app-debug.apk`
  (Android SDK の platform-tools に入っている `adb` を使用)。
- **APK を直接転送**: APK ファイルをスマホに送り (クラウドストレージ、
  USBファイル転送、メール添付など)、ファイルを開いてインストールします。
  初回は「提供元不明のアプリ」のインストールを許可する設定が必要です
  (Android のバージョンによって設定場所が異なります)。

#### ライブコーディング時の注意

- Bluetooth スピーカーは **音の遅延 (レイテンシ)** が有線接続より大きくなりがちです。
  リズムに合わせて即興演奏する用途では、可能であれば有線スピーカー/
  イヤホンジャックや USB オーディオインターフェースの使用を推奨します。
- 画面ロックを防ぐ Screen Wake Lock は Android の WebView (Chromium ベース) でも
  概ね動作しますが、端末の WebView のバージョンが古い場合は非対応のことがあり、
  その場合は既存の実装どおり黙って失敗し (エラー表示なし)、アプリ自体は
  通常どおり動作します。
- 出力デバイス切り替え (`setSinkId`) は WebView 内では使えない可能性が高く、
  その場合は既存のフォールバック表示 (「対応していません」) がそのまま
  表示されます。Bluetooth スピーカーの選択自体は Android の設定 (または
  通知パネルのクイック設定) 側で行ってください。

#### 既知の制限 (Android アプリ版)

- `assembleDebug` でのビルド成功は確認済みですが、**実機での動作確認は
  まだ行っていません** (スプラッシュ/ステータスバー周りの見た目の変更は
  このセッションではコード上の調整のみで、実機/エミュレータでの見た目確認は
  未実施です)。
- デバッグ版 APK は Android の既定のデバッグ鍵で自己署名されています。
  配布 (Google Play 等) には別途リリース署名鍵の用意と `assembleRelease` /
  `bundleRelease` が必要です。
- 画面の向きは固定していません (縦横どちらでも起動・回転できます)。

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
- `src/music/rng.ts` — シード可能な決定論的疑似乱数 (mulberry32)。テストで
  ランダム系の変換を再現可能にするために使用。
- `src/pattern/transform.ts` — every/fast/rev/chop/scramble/degradeBy/irand
  という Tidal 風の変換を `FlatHit[]` に対して適用する純粋関数群と、
  パターン欄2行目のミニ記法ディレクティブのパーサー/逆変換。
- `src/audio/vowel.ts` — 母音フォルマントの簡易近似テーブル (F1/F2)。
- `src/audio/wakeLock.ts` — Screen Wake Lock API の薄いラッパー。
- `src/state/buildMacro.ts` — ビルドアップ・マクロ (0..1 → 各パラメータへの補間)。
- `src/audio/scheduler.ts` — `scheduleCycle` という純粋関数が、パターン・
  BPM・スウィングから1サイクル分のヒットを絶対時刻 (`AudioContext.currentTime`
  系) で計算します。`LookaheadScheduler` がこれを一定間隔 (`setInterval`) で
  未来に向かって先読みし、オーディオのタイミング自体は `AudioContext` の
  絶対時刻に基づいて予約されるので、JS のタイマーのジッタがあっても音のリズムは
  ズレません ("A Tale of Two Clocks" 方式)。ライブ鍵盤のクオンタイズも、
  この先読みスケジューラと同じ絶対時刻の基準点を使って次の16分音符を計算するので
  ズレません。パート単位の `every`/`chop`/`scramble`/`jux` 変換は、この
  スケジューラが `flattenPattern` の直後・ヒット確定の前に `transform.ts` の
  関数を適用する形で組み込まれています (既存の `scheduleCycle` の呼び出し方は
  変えずに済むよう、`transform` フィールドを省略可能にして後方互換を保っています)。
- `src/audio/synth.ts` — キック/ハット/ベース/ノイズ/メロディ/ブレイクビートの
  発音関数。すべて `OscillatorNode` / `AudioBufferSourceNode` (ホワイトノイズ) +
  `BiquadFilterNode` + `GainNode` のエンベロープで合成しています。pan 指定があれば
  `StereoPannerNode` を1つ挟んで jux のステレオ分離を実現します。
- `src/audio/engine.ts` — `AudioContext` のグラフ構築 (マスターフィルター、
  ディレイ、合成リバーブ、常時オンのリミッター) とスケジューラの駆動、ノブの値を
  AudioParam に即時反映する処理、cutoff の sine LFO の瞬時値計算、ライブノートの
  量子化再生、出力デバイス切り替え、Wake Lock の取得/解放を担当します。
  `latencyHint: "interactive"` で低遅延寄りに初期化します。
- `src/state/store.ts` — パート・マスター・キー・ライブ状態 (ミュート/ソロ/
  クオンタイズ等)・変換設定 (`TransformConfig`)・cutoff LFO 設定を持つ
  最小限の pub/sub ストア。

### テスト

スケジューラは実際の `AudioContext` を使わず、時刻を手動で進める疑似クロックで
ヘッドレステストしています (`test/scheduler.test.ts`)。setInterval 呼び出しの
タイミングがバラついても (ジッタをわざと再現しています)、各ヒットの絶対時刻が
ズレないことを検証します。パターンのパース・展開は `test/pattern.test.ts`、
スケールスナップ (度数→MIDI変換) は `test/scale.test.ts`、アルペジオの順序生成は
`test/arpeggiator.test.ts`、every/fast/rev/chop/scramble/degradeBy/irand と
ミニ記法ディレクティブのパース/逆変換は `test/transform.test.ts` (乱数は
シード可能な関数を注入して決定論的にテスト)、ビルドアップ・マクロの補間は
`test/buildMacro.test.ts`、ディレイ同期/リバーブサイズ/cutoff LFO のレンジ計算は
`test/params.test.ts` で確認しています。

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

#### GitHub Pages への公開

このリポジトリは `https://licht10expr-ctrl.github.io/techknobs/` のような
**サブパス配信** を想定しています。`base: "./"` が相対パスなので、JS/CSS や
`manifest.webmanifest` / `sw.js` / アイコンへの参照もサブパス配下でそのまま
解決されます (Service Worker の登録・スコープ・キャッシュ対象もすべて相対パス
`./sw.js` 等を使っているため、`/techknobs/` 配下に置かれても正しく自分自身の
ディレクトリをスコープにします)。

`.github/workflows/pages.yml` に、`main`/`master` への push (および手動実行)
をトリガーに `npm ci` → `npm test` → `npm run build` → `dist/` を GitHub Pages
にデプロイするワークフローを用意しています。リポジトリの Settings → Pages で
Source を "GitHub Actions" に設定すれば、push するだけで公開されます。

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
- `docs/style-reference.md` の分析自体が「実際の画面上のコードは見えていない」
  前提の推測であることに注意してください。このアプリの every/chop/scramble/
  jux/degrade/irand/母音フォルマントは、その様式を Web Audio 合成で近似したもので
  あり、本物の TidalCycles の `chop`/`scramble` 等と完全に同じアルゴリズムでは
  ありません。
- ブレイクビートパートはキック/スネア/ハットの3音色のみの簡易合成です
  (サンプルは使わないという制約上、実際のブレイクビーツの音色の多様さには
  及びません)。
- 母音フォルマントは F1/F2 の2バンドパスのみの簡易近似で、厳密な声道モデルでは
  ありません。
- jux (ステレオ拡張) は同じヒットを2系統 (左右) 発音するぶん、同時発音数が
  増えます。chop を高くした状態でさらに jux を有効にすると、低スペック端末では
  負荷が高くなることがあります。
- cutoff の sine LFO は (持続的な波形ではなく) ヒットごとの発音時刻でサンプリング
  した瞬時値をそのヒットのフィルタに焼き込む方式です。ヒット間隔が広いパートでは
  LFO の滑らかさよりも「ヒットごとに段階的に変化する」印象になります。
- PWA アイコン (PNG/maskable 含む) は `npm run build` 時に自動生成されます
  (`scripts/generate-icons.cjs`、追加 npm 依存なし)。このセッションでは
  サンドボックスの制約により `npm run build`/`npm run icons` を実際には
  実行できなかったため、`public/icons/*.png` が実際に生成されることの確認は
  次回のビルド (ローカルまたは CI) 時に行われます。

---

## English

### Quick start

```bash
npm install
npm run dev
```

Open the printed URL in any desktop or mobile browser. Tap/click **▶ 再生 (Play)**
once and a ~128 BPM, 6-part techno loop (kick / hat-noise / acid bass / noise
texture / melody-arpeggio / breakbeat) starts immediately. Every knob, pattern
box, and step pad can be touched while the loop keeps playing — changes land
on the next lookahead window without breaking the groove.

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

### Breakcore/Algorave-style transforms (every, chop, scramble, jux, degrade, irand)

Based on the live-coding performance style analysis in `docs/style-reference.md`
(an AI-generated approximation of the DOMMUNE Algorave stream's vibe —
**note that the analysis itself states the actual on-screen code was never
visible**, so treat it as a stylistic approximation, not a transcription), this
app adds the following transforms. Every part has a shared "変換 (Transform)"
row of knobs/toggles, and you can also type them as mini-notation directives on
the pattern box's second line (see below).

- **Breakbeat part**: a 6th part that synthesizes kick/snare/hat together as one
  drum break. Default pattern: `k h s h k h s h`.
- **Chop**: 1–32. Subdivides each hit into N equal micro-retriggers in place
  (matches the reference's `chop 16`–`32`).
- **Scramble**: 0 (off)–16. Divides the cycle into N equal windows and
  randomly swaps which window's content plays where, every cycle.
- **every**: applies a transform (fast2 / rev / chop16) only once every N
  cycles (matches `every 4 (fast 2)` etc. in the reference).
- **jux (stereo widen)**: when on, the left channel plays the original pattern
  and the right channel plays a reversed (`rev`) copy simultaneously
  (matches `jux rev`).
- **cutoff LFO**: sweeps the cutoff with a sine wave (default range ~800–10000Hz,
  matching the reference; the "LFO幅/width" knob controls how wide the sweep is).
- **Vowel formant (melody only)**: pick "あ/え/い/お" (a/e/i/o) to replace the
  normal lowpass filter with a simple 2-band-pass formant filter approximation
  (matches `# vowel "a e i o"`).
- **irand (melody only)**: when on, each hit picks a fresh random scale degree
  within "irand幅/range" instead of the written pattern — still always
  scale-safe since it's degree-based.
- **density/degrade**: the existing "密度 (density)" knob already behaves like
  Tidal's `degradeBy` (lower = more hits dropped).

#### Live-code mini-notation (pattern box, line 2)

Each part's pattern box now accepts 2 lines: line 1 is the usual hit/degree
pattern, line 2 (optional) is a space-separated list of transform directives.

```
0 2 4 ~ 7 <5 3>
every 4 fast2 chop 16 scramble 8 jux irand 8 degrade 0.2
```

Typing alone doesn't change anything — press **「評価」(Evaluate) or
Ctrl+Enter** to commit. A malformed line shows a Japanese error message without
interrupting the currently playing audio. Turning a knob also updates line 2's
display automatically (only while the textbox isn't focused).

Recognized directive keywords: `every N`, `fast2` / `rev` / `chop16` (the every
payload), `chop N`, `scramble N`, `jux`, `irand N`, `degrade 0..1` (maps to the
density knob).

### Build-up macro

The master panel's **ビルドアップ (Build-up)** knob (0–100%) sweeps a rough
"sparse intro → build-up → dense climax" arc with a single control: it
interpolates the master filter opening up, the breakbeat part's
density/chop/scramble/every, the melody's jux, and the hat/melody send
amounts. You can still fine-tune every individual knob afterward.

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

### Live coding on mobile (Android)

Toward the end goal of "casual live coding on a phone," this app includes:

- **Mobile-first, responsive layout** for both portrait and landscape, with
  large touch targets (knobs, step pads, mute/solo buttons are all ≥36px).
- **Touch-friendly knobs**: Pointer Events + `touch-action: none` on the knob
  itself prevents page scrolling from fighting a vertical drag gesture;
  tap-only controls like the live keyboard use `touch-action: manipulation`
  instead (blocks double-tap zoom only).
- **Live-code evaluate box**: the 2-line pattern `<textarea>` plus an
  "評価 (Evaluate)" button lets you type on a phone's on-screen keyboard and
  commit with a tap (or Ctrl+Enter on an external keyboard). Errors show in
  Japanese inline without stopping the currently playing audio.
- **PWA support**: `manifest.webmanifest` (install to home screen), `sw.js`
  (offline caching via Service Worker), and icons (`icon.svg` favicon plus
  auto-generated PNG/maskable icons) are included. Open it in mobile Chrome
  and "Add to Home Screen" for an app-like, fullscreen launch (still works
  under a sub-path thanks to `base: "./"`).
- **Staying alive in the background**: the first tap/click resumes the
  `AudioContext`. While playing, it acquires a Screen Wake Lock where
  supported, and on `visibilitychange` (returning from the background) it
  resumes the `AudioContext` and re-acquires the wake lock automatically.
- **Capacitor-ready structure**: nothing under `src/` uses Node-only APIs —
  only standard browser Web APIs — so the app wraps directly into a native
  Android app via [Capacitor](https://capacitorjs.com/). See the next section
  for the actual build steps. `AudioContext.setSinkId` likely isn't available
  inside a WebView; the existing fallback UI already handles that gracefully.
  PWA icons (PNG + maskable variants) are generated automatically by
  `npm run build` via `scripts/generate-icons.cjs` (zero extra npm deps).

### Building the Android app (APK)

On top of the PWA, this repo builds into an offline-capable Android app
(debug APK) via [Capacitor](https://capacitorjs.com/) 9, bundling `dist/`
directly on-device. The `android/` directory is already part of this repo
(`npx cap add android` has been run).

**Requirements**: Node.js 24+, JDK 21, Android SDK (compileSdk/targetSdk 37,
Android SDK Platform 37 — easiest via Android Studio), and an
`android/local.properties` file with `sdk.dir=/path/to/sdk` (gitignored;
Android Studio creates it automatically on first open).

**Setup**:

```bash
npm install
```

This installs `@capacitor/core` / `@capacitor/cli` / `@capacitor/android`
(9.1.0). If starting from scratch without `android/`, run `npx cap add
android` (only while `android/` doesn't exist yet) then `npm run
android:icons`.

Launcher icons and the splash screen are generated by `npm run android:icons`
(`scripts/generate-android-icons.cjs`, zero extra deps) into `android/app/src/
main/res/`: legacy `ic_launcher`/`ic_launcher_round` plus Android 8+ adaptive
icon layers, and a dark-themed splash screen (app background color + the knob
icon, replacing Capacitor's default white-background/blue-logo splash) across
every density/orientation. Re-run it any time to regenerate.

These are already committed to the repo, so **no manual native tweaks are
needed** — for reference:

- **Autoplay restriction**: Capacitor 9's own `Bridge.java` already calls
  `WebSettings.setMediaPlaybackRequiresUserGesture(false)`, so no
  `MainActivity` changes are required; it works together with the existing
  "resume AudioContext on first tap" design.
- **Orientation**: no `android:screenOrientation` is set on the `<activity>`
  (both orientations work). `android:windowSoftInputMode="adjustResize"` is
  set so the live-code evaluate box isn't covered by the on-screen keyboard.
- **System bars**: `MainActivity` calls `EdgeToEdge.enable(this)`, so system
  bars are transparent and content draws behind them. `styles.xml` sets light
  (white) status/nav bar icons (`windowLightStatusBar`/
  `windowLightNavigationBar` = false) with a transparent-color fallback, and
  `src/styles.css` adds `env(safe-area-inset-*)` padding to `#app` so the
  header/knobs never sit under a notch or status bar.
- The unused default Android Studio launcher art (teal grid + robot vector
  drawables) was removed after confirming nothing referenced it — the actual
  adaptive icon points at the generated `@mipmap/ic_launcher_foreground`/
  `ic_launcher_background` PNGs instead.

**Build**:

```bash
npm run android:build
```

This runs `npm run build` → `npx cap sync android` → `cd android &&
./gradlew assembleDebug`. The resulting APK is at
`android/app/build/outputs/apk/debug/app-debug.apk`. Install via `adb install
-r <path>` over USB debugging, or transfer the APK to the phone and allow
"install from unknown sources."

**Live-coding notes**: Bluetooth speakers add latency — prefer a wired
connection for tight rhythmic timing. Screen Wake Lock generally works in
Android's Chromium-based WebView but fails silently on older WebView
versions (same behavior as the web version). Output device selection
(`setSinkId`) likely isn't available in the WebView; switch Bluetooth output
via Android's system settings instead.

**Known limitations (Android app)**: `assembleDebug` builds successfully, but
this app hasn't been verified visually/functionally on a real device or
emulator yet (the splash/status-bar changes in this session were code-only).
The debug APK is self-signed with Android's default debug key; shipping to
Google Play would need a release signing key and
`assembleRelease`/`bundleRelease`. Screen orientation is not locked.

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
- `src/music/rng.ts` — a seedable deterministic PRNG (mulberry32), used so
  random-based transforms can be reproduced exactly in tests.
- `src/pattern/transform.ts` — pure functions implementing the Tidal-style
  every/fast/rev/chop/scramble/degradeBy/irand transforms over `FlatHit[]`,
  plus the parser/stringifier for the pattern box's line-2 mini-notation
  directives.
- `src/audio/vowel.ts` — the simplified vowel-formant (F1/F2) lookup table.
- `src/audio/wakeLock.ts` — a thin wrapper around the Screen Wake Lock API.
- `src/state/buildMacro.ts` — the build-up macro (0..1 → interpolated params).
- `src/audio/scheduler.ts` — `scheduleCycle` is a pure function that turns a
  pattern + BPM + swing into absolute `AudioContext.currentTime`-based hit
  timestamps for one cycle. `LookaheadScheduler` drives this ahead of real time
  on a `setInterval`, following the classic "A Tale of Two Clocks" pattern —
  because playback timing is always scheduled against the Web Audio clock
  itself, jitter in the JS timer never causes audible drift. Live-keyboard
  quantization reuses this same absolute-time anchor to find the next 16th
  note, so it never drifts either. Per-part `every`/`chop`/`scramble`/`jux`
  transforms are wired in right after `flattenPattern`, before hits are
  finalized — the `transform` field is optional so the existing `scheduleCycle`
  call shape (and all its existing tests) stay unchanged for callers that don't
  pass one.
- `src/audio/synth.ts` — synthesis for kick / hat / bass / noise / melody /
  breakbeat, all built from `OscillatorNode` / white-noise
  `AudioBufferSourceNode`, `BiquadFilterNode`, and `GainNode` envelopes. A
  `StereoPannerNode` is inserted when a hit carries a pan value, which is how
  jux's stereo split is realized.
- `src/audio/engine.ts` — builds the `AudioContext` graph (master filter,
  delay, a synthesized reverb impulse, an always-on limiter), drives the
  scheduler, applies knob values to `AudioParam`s live, samples the cutoff sine
  LFO's instantaneous value per hit, plays quantized live notes, switches
  output devices, and acquires/releases the Wake Lock. Initialized with
  `latencyHint: "interactive"` for lower latency.
- `src/state/store.ts` — a minimal pub/sub store holding part/master/key
  params, live-performance state (mute/solo, quantize, etc), per-part
  `TransformConfig`, and cutoff-LFO config.

### Tests

The scheduler is tested headlessly with a mocked clock instead of a real
`AudioContext` (`test/scheduler.test.ts`) — it feeds `tick()` a deliberately
jittery sequence of timestamps and asserts every hit still lands at the exact
expected absolute time. Pattern parsing/flattening is covered in
`test/pattern.test.ts`, scale snapping (degree → MIDI) in `test/scale.test.ts`,
arpeggio ordering in `test/arpeggiator.test.ts`, every/fast/rev/chop/scramble/
degradeBy/irand plus the mini-notation directive parser/stringifier in
`test/transform.test.ts` (random-based cases inject a seedable function for
determinism), the build-up macro's interpolation in `test/buildMacro.test.ts`,
and delay-sync/reverb-size/cutoff-LFO range math in `test/params.test.ts`.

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

#### Publishing to GitHub Pages

This repo is set up for **sub-path hosting**, e.g.
`https://licht10expr-ctrl.github.io/techknobs/`. Because `base: "./"` is
relative, the JS/CSS bundle as well as `manifest.webmanifest` / `sw.js` /
icons all resolve correctly under a sub-path (the Service Worker's
registration, scope, and cached core assets are all relative paths too, so it
scopes itself to whatever directory it's served from).

`.github/workflows/pages.yml` runs `npm ci` → `npm test` → `npm run build` →
deploys `dist/` to GitHub Pages on every push to `main`/`master` (or manual
dispatch). Set the repo's Settings → Pages → Source to "GitHub Actions" and
pushing is enough to publish.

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
- The analysis in `docs/style-reference.md` itself admits the actual on-screen
  code was never visible — it's an educated guess at the style. This app's
  every/chop/scramble/jux/degrade/irand/vowel-formant implementations are a
  Web-Audio-synthesis approximation of that style, not a faithful
  reimplementation of real TidalCycles' `chop`/`scramble`/etc. algorithms.
- The breakbeat part only synthesizes 3 timbres (kick/snare/hat) — being
  sample-free, it can't match the timbral variety of a real breakbeat.
- The vowel formant is a simplified 2-band-pass (F1/F2) approximation, not a
  real vocal-tract model.
- jux (stereo widen) doubles the number of simultaneous voices for that part;
  combined with a high chop value, this can get CPU-heavy on low-end devices.
- The cutoff sine LFO is sampled once per hit's trigger time (baked into that
  hit's filter), not a continuously modulated waveform — parts with sparse
  hits will sound more "stepped" than smoothly swept.
- PWA icon PNGs (incl. maskable) are generated by `scripts/generate-icons.cjs`,
  chained into `npm run build` via `npm run icons` (zero extra npm
  dependencies). This session's sandbox didn't allow running any Node/npm
  command, so the actual `public/icons/*.png` files weren't produced or
  verified here — they'll be created the next time anyone (or CI) runs
  `npm run build` or `npm run icons`.
