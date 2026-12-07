/**
 * PWA 用アイコン (192x192 / 512x512 PNG、通常版+maskable版) を、追加の npm 依存
 * なしで生成するスクリプト。Node 標準の zlib/fs だけで最小限の PNG エンコーダを
 * 自前実装している。見た目はアプリのロータリーノブを模した単純な円形アイコン。
 *
 * maskable 版は Android のアダプティブアイコン仕様に合わせ、重要な図形を中央の
 * 安全領域 (概ね直径80%) に収め、キャンバス全体を不透明な背景色で塗りつぶす。
 * (通常版も背景は全面塗りつぶしだが、図形自体がキャンバスいっぱいに近いサイズ。
 *  maskable 版は図形を一回り小さくして、円形/角丸でクロップされても欠けないようにする。)
 *
 * 使い方: node scripts/generate-icons.cjs (または npm run icons)
 */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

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

/**
 * @param {number} size 出力する正方形アイコンの一辺(px)
 * @param {{ maskable?: boolean }} [options]
 *   maskable=true の場合、図形を安全領域(直径80%)に収める分、半径を小さくする。
 *   背景はどちらのモードでもキャンバス全体を不透明色で塗りつぶす。
 */
function makeIconPng(size, options) {
  const maskable = Boolean(options && options.maskable);
  const width = size;
  const height = size;
  // 各行は「フィルタタイプ(1バイト, 0=none)」+ RGBA(4バイト) * width
  const raw = Buffer.alloc((width * 4 + 1) * height);
  const cx = width / 2;
  const cy = height / 2;
  // maskable: 安全領域(直径80% = 半径40%)にきっちり収まるよう、余裕を持って半径36%にする。
  // any: 従来どおりキャンバスいっぱいに近い半径46%。
  const radius = width * (maskable ? 0.36 : 0.46);
  const pointerAngle = -Math.PI / 2 + 0.35;

  const bg = [0x15, 0x16, 0x1b];
  const ring = [0x26, 0x29, 0x33];
  const body = [0x3a, 0x3f, 0x52];
  const innerDark = [0x19, 0x1a, 0x21];
  const pointer = [0xff, 0xd1, 0x66];

  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0; // filter: none
    for (let x = 0; x < width; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.sqrt(dx * dx + dy * dy);
      // キャンバス全体を背景色で塗ってから、円形のノブ本体を重ねる
      // (maskable では円の外側=背景色がそのままクロップされる余白になる)。
      let color;
      if (d > radius) {
        color = bg;
      } else if (d > radius * 0.78) {
        color = ring;
      } else if (d > radius * 0.55) {
        color = body;
      } else {
        color = innerDark;
      }

      if (d < radius * 0.58 && d > radius * 0.16) {
        const angle = Math.atan2(dy, dx);
        const diff = Math.atan2(Math.sin(angle - pointerAngle), Math.cos(angle - pointerAngle));
        if (Math.abs(diff) < 0.11) color = pointer;
      }

      const idx = rowStart + 1 + x * 4;
      raw[idx] = color[0];
      raw[idx + 1] = color[1];
      raw[idx + 2] = color[2];
      raw[idx + 3] = 255; // 常に不透明 (maskable の要件: 透過なし)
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

const outDir = path.join(__dirname, "..", "public", "icons");
fs.mkdirSync(outDir, { recursive: true });

for (const size of [192, 512]) {
  const png = makeIconPng(size, { maskable: false });
  const file = path.join(outDir, `icon-${size}.png`);
  fs.writeFileSync(file, png);
  console.log(`wrote public/icons/icon-${size}.png (${png.length} bytes)`);

  const maskablePng = makeIconPng(size, { maskable: true });
  const maskableFile = path.join(outDir, `icon-maskable-${size}.png`);
  fs.writeFileSync(maskableFile, maskablePng);
  console.log(`wrote public/icons/icon-maskable-${size}.png (${maskablePng.length} bytes)`);
}
