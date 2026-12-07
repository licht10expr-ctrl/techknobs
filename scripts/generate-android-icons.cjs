/**
 * Capacitor で生成された Android プロジェクト (android/) 向けに、ランチャー
 * アイコン一式 (レガシー ic_launcher / ic_launcher_round と、Android 8+ 向けの
 * アダプティブアイコン foreground/background) と、スプラッシュ画面
 * (drawable, drawable-port, drawable-land 配下の splash.png、全密度) を
 * 追加 npm 依存なしで生成する。
 *
 * 見た目は public/ の PWA アイコン (scripts/generate-icons.cjs) と同じ
 * ロータリーノブのグラフィックで統一している (エンコーダ部分は依存を増やさない
 * ため、あえて自己完結するよう重複実装している)。スプラッシュは Capacitor の
 * 既定 (白背景+青ロゴ) の代わりに、アプリの暗い背景色+中央にノブのアイコンを
 * 配置したデザインにする。
 *
 * 前提: `npx cap add android` を実行済みで `android/app/src/main/res/` が
 * 存在すること。まだ実行していない場合はエラーで終了する
 * (`android/` を先に作ってしまうと、その後の `npx cap add android` が
 *  「platform already exists」で失敗してしまうため)。
 *
 * 使い方: npx cap add android を実行した後に
 *   node scripts/generate-android-icons.cjs  (または npm run android:icons)
 */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const PROJECT_ROOT = path.join(__dirname, "..");
const RES_DIR = path.join(PROJECT_ROOT, "android", "app", "src", "main", "res");

if (!fs.existsSync(RES_DIR)) {
  console.error(
    "android/app/src/main/res が見つかりません。先に `npx cap add android` を実行してから、" +
      "このスクリプト (npm run android:icons) を実行してください。",
  );
  process.exit(1);
}

// --- 最小限の PNG エンコーダ (public/icons 用スクリプトと同じロジックを自己完結で再実装) ---

function makeCrcTable() {
  const table = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
}
const CRC_TABLE = makeCrcTable();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

/** rgba: 1ピクセルあたり [r,g,b,a] を返す関数 (x, y) => [r,g,b,a]。正方形以外も可。 */
function encodePng(width, height, pixelFn) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0; // フィルタタイプ: none
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixelFn(x, y);
      const idx = rowStart + 1 + x * 4;
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw);
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([signature, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

// --- ノブのグラフィック ---

const BG = [0x15, 0x16, 0x1b];
const RING = [0x26, 0x29, 0x33];
const BODY = [0x3a, 0x3f, 0x52];
const INNER_DARK = [0x19, 0x1a, 0x21];
const POINTER = [0xff, 0xd1, 0x66];
const POINTER_ANGLE = -Math.PI / 2 + 0.35;

/** ノブの色を返す。半径の外側 (背景扱いになる領域) では null を返す。 */
function knobColor(dx, dy, radius) {
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d > radius) return null;
  let color = d > radius * 0.78 ? RING : d > radius * 0.55 ? BODY : INNER_DARK;
  if (d < radius * 0.58 && d > radius * 0.16) {
    const angle = Math.atan2(dy, dx);
    const diff = Math.atan2(Math.sin(angle - POINTER_ANGLE), Math.cos(angle - POINTER_ANGLE));
    if (Math.abs(diff) < 0.11) color = POINTER;
  }
  return color;
}

/** レガシーの ic_launcher / ic_launcher_round 用: キャンバス全体を不透明に塗る。 */
function legacyIconPng(size) {
  const radius = size * 0.46;
  return encodePng(size, size, (x, y) => {
    const color = knobColor(x - size / 2, y - size / 2, radius) ?? BG;
    return [color[0], color[1], color[2], 255];
  });
}

/**
 * アダプティブアイコンの foreground レイヤー: システムのマスク (丸・角丸など) で
 * クロップされても欠けないよう、安全領域 (直径 66/108 ≈ 61%) に収めた半径で描き、
 * それ以外は透過にする (背景は background レイヤーが担当する)。
 */
function foregroundIconPng(size) {
  const radius = size * 0.3;
  return encodePng(size, size, (x, y) => {
    const color = knobColor(x - size / 2, y - size / 2, radius);
    if (!color) return [0, 0, 0, 0];
    return [color[0], color[1], color[2], 255];
  });
}

/** アダプティブアイコンの background レイヤー: アプリの暗い背景色で単色塗り。 */
function backgroundIconPng(size) {
  return encodePng(size, size, () => [BG[0], BG[1], BG[2], 255]);
}

/**
 * スプラッシュ画面: Capacitor 既定の白背景+青ロゴの代わりに、アプリの暗い背景色
 * 全面塗りつぶし+中央にノブのアイコンを配置する。縦長/横長どちらの比率でも
 * 短辺を基準にノブの大きさを決めるので、極端な縦横比でも破綻しない。
 */
function splashPng(width, height) {
  const shortSide = Math.min(width, height);
  const radius = shortSide * 0.22;
  const cx = width / 2;
  const cy = height / 2;
  return encodePng(width, height, (x, y) => {
    const color = knobColor(x - cx, y - cy, radius) ?? BG;
    return [color[0], color[1], color[2], 255];
  });
}

const ADAPTIVE_ICON_XML = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`;

const DENSITIES = {
  mdpi: 1,
  hdpi: 1.5,
  xhdpi: 2,
  xxhdpi: 3,
  xxxhdpi: 4,
};

const LEGACY_BASE_SIZE = 48; // mdpi での ic_launcher サイズ (dp=px換算)
const ADAPTIVE_BASE_SIZE = 108; // mdpi でのアダプティブアイコン full-bleed サイズ

for (const [density, scale] of Object.entries(DENSITIES)) {
  const mipmapDir = path.join(RES_DIR, `mipmap-${density}`);
  fs.mkdirSync(mipmapDir, { recursive: true });

  const legacySize = Math.round(LEGACY_BASE_SIZE * scale);
  const adaptiveSize = Math.round(ADAPTIVE_BASE_SIZE * scale);

  const legacy = legacyIconPng(legacySize);
  fs.writeFileSync(path.join(mipmapDir, "ic_launcher.png"), legacy);
  fs.writeFileSync(path.join(mipmapDir, "ic_launcher_round.png"), legacy);

  fs.writeFileSync(path.join(mipmapDir, "ic_launcher_foreground.png"), foregroundIconPng(adaptiveSize));
  fs.writeFileSync(path.join(mipmapDir, "ic_launcher_background.png"), backgroundIconPng(adaptiveSize));

  console.log(`mipmap-${density}: ic_launcher(${legacySize}), adaptive layers(${adaptiveSize})`);
}

const anydpiDir = path.join(RES_DIR, "mipmap-anydpi-v26");
fs.mkdirSync(anydpiDir, { recursive: true });
fs.writeFileSync(path.join(anydpiDir, "ic_launcher.xml"), ADAPTIVE_ICON_XML);
fs.writeFileSync(path.join(anydpiDir, "ic_launcher_round.xml"), ADAPTIVE_ICON_XML);

console.log("mipmap-anydpi-v26: ic_launcher.xml / ic_launcher_round.xml (adaptive icon descriptors)");

// --- スプラッシュ画面 (Cordova/Capacitor の慣例に従ったポートレート/ランドスケープの密度別サイズ) ---

const SPLASH_PORTRAIT_SIZES = {
  mdpi: [320, 480],
  hdpi: [480, 800],
  xhdpi: [720, 1280],
  xxhdpi: [960, 1600],
  xxxhdpi: [1280, 1920],
};

const SPLASH_LANDSCAPE_SIZES = {
  mdpi: [480, 320],
  hdpi: [800, 480],
  xhdpi: [1280, 720],
  xxhdpi: [1600, 960],
  xxxhdpi: [1920, 1280],
};

for (const [density, [width, height]] of Object.entries(SPLASH_PORTRAIT_SIZES)) {
  const dir = path.join(RES_DIR, `drawable-port-${density}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "splash.png"), splashPng(width, height));
  console.log(`drawable-port-${density}/splash.png (${width}x${height})`);
}

for (const [density, [width, height]] of Object.entries(SPLASH_LANDSCAPE_SIZES)) {
  const dir = path.join(RES_DIR, `drawable-land-${density}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "splash.png"), splashPng(width, height));
  console.log(`drawable-land-${density}/splash.png (${width}x${height})`);
}

// 密度/向き修飾子のどちらにも一致しない場合のフォールバック (port-mdpi と同サイズ)。
const defaultDrawableDir = path.join(RES_DIR, "drawable");
fs.mkdirSync(defaultDrawableDir, { recursive: true });
fs.writeFileSync(path.join(defaultDrawableDir, "splash.png"), splashPng(320, 480));
console.log("drawable/splash.png (320x480, fallback)");

console.log("Android launcher icons + splash screens generated.");
