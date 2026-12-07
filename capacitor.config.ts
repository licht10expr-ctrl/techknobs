import type { CapacitorConfig } from "@capacitor/core";

/**
 * Capacitor 設定。`dist/` (Vite のビルド出力、相対パス base: "./" のまま) を
 * そのまま WebView に同梱してオフラインで動かす。
 *
 * - appId は Android の applicationId / iOS の Bundle ID にも使われる。
 * - androidScheme: "https" は既定値のまま (Capacitor の WebView は
 *   `https://localhost` から配信され、Web Audio の secure context 要件や
 *   Cookie/Storage のオリジン挙動を Web 版と揃えられる)。
 */
const config: CapacitorConfig = {
  appId: "io.github.licht10expr.techknobs",
  appName: "TECHKNOBS",
  webDir: "dist",
  server: {
    androidScheme: "https",
  },
};

export default config;
