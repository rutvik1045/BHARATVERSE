// §15.1 (Android column) / §17 11.2 — what kind of machine are we on, and what
// does that change? Detection is a pure function over a snapshot so the rules
// can be tested; only `currentDeviceSnapshot()` touches the browser.
export interface DeviceSnapshot {
  userAgent: string;
  maxTouchPoints: number;
  coarsePointer: boolean;
  deviceMemoryGb?: number;
  hardwareConcurrency?: number;
  devicePixelRatio: number;
}

export interface DeviceProfile {
  handheld: boolean;
  coarsePointer: boolean;
  touchPoints: number;
  dprCap: number;
  renderScaleRange: readonly [number, number];
  suggestedTier: 'low' | 'medium' | 'high';
  memoryBudgetMb: number;
}

/** §15.1: Android gets DPR 1.5, render scale 0.5–0.7, 700 MB. */
export const MOBILE_LIMITS = {
  dprCap: 1.5,
  renderScale: [0.5, 0.7] as const,
  memoryBudgetMb: 700,
} as const;

export const PC_LIMITS = {
  dprCap: 2,
  renderScale: [0.5, 1.0] as const,
  memoryBudgetMb: 1600,
} as const;

const MOBILE_UA = /android|iphone|ipad|ipod|mobile|silk|kindle/i;

export function isHandheld(snapshot: DeviceSnapshot): boolean {
  if (MOBILE_UA.test(snapshot.userAgent)) return true;
  // A touch-only device with no hover pointer is a phone or tablet even when
  // the UA has been flattened (iPadOS reports a desktop Safari string).
  return snapshot.coarsePointer && snapshot.maxTouchPoints > 0 && snapshot.maxTouchPoints < 3;
}

export function profileForDevice(snapshot: DeviceSnapshot): DeviceProfile {
  const handheld = isHandheld(snapshot);
  return {
    handheld,
    coarsePointer: snapshot.coarsePointer,
    touchPoints: snapshot.maxTouchPoints,
    dprCap: handheld ? MOBILE_LIMITS.dprCap : PC_LIMITS.dprCap,
    renderScaleRange: handheld ? MOBILE_LIMITS.renderScale : PC_LIMITS.renderScale,
    suggestedTier: handheld ? 'low' : 'medium',
    memoryBudgetMb: handheld ? MOBILE_LIMITS.memoryBudgetMb : PC_LIMITS.memoryBudgetMb,
  };
}

/** Effective backing-store scale: device DPR capped, then the player's render scale. */
export function backingScale(devicePixelRatio: number, renderScale: number, cap: number): number {
  const dpr = Number.isFinite(devicePixelRatio) ? devicePixelRatio : 1;
  const scale = Number.isFinite(renderScale) ? renderScale : 1;
  return Math.max(0.5, Math.min(dpr, cap) * scale);
}

export function currentDeviceSnapshot(): DeviceSnapshot {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') {
    return { userAgent: '', maxTouchPoints: 0, coarsePointer: false, devicePixelRatio: 1 };
  }
  const agent = navigator.userAgent ?? '';
  const coarse =
    typeof window.matchMedia === 'function'
      ? (() => {
          try {
            return window.matchMedia('(pointer: coarse)').matches;
          } catch {
            return false;
          }
        })()
      : false;
  const device = navigator as Navigator & { deviceMemory?: number };
  return {
    userAgent: agent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    coarsePointer: coarse,
    deviceMemoryGb: device.deviceMemory,
    hardwareConcurrency: navigator.hardwareConcurrency,
    devicePixelRatio: window.devicePixelRatio || 1,
  };
}

export function currentDeviceProfile(): DeviceProfile {
  return profileForDevice(currentDeviceSnapshot());
}
