/**
 * 再生中に画面が自動ロックされてオーディオが止まってしまうのを防ぐ、
 * Screen Wake Lock API の薄いラッパー。非対応ブラウザでは何もしない。
 */
type WakeLockSentinelLike = { release: () => Promise<void> };
type NavigatorWithWakeLock = Navigator & {
  wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
};

export class WakeLockController {
  private sentinel: WakeLockSentinelLike | null = null;

  async acquire(): Promise<void> {
    const nav = navigator as NavigatorWithWakeLock;
    if (!nav.wakeLock) return;
    try {
      this.sentinel = await nav.wakeLock.request("screen");
    } catch {
      // 非対応・拒否された場合は無視 (再生自体は続行する)。
      this.sentinel = null;
    }
  }

  async release(): Promise<void> {
    const current = this.sentinel;
    this.sentinel = null;
    try {
      await current?.release();
    } catch {
      // noop
    }
  }

  get isActive(): boolean {
    return this.sentinel !== null;
  }
}
