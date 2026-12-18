/**
 * Safe tactile haptic helper for mobile field controls (respects Settings toggle).
 */
export type HapticKind = 'tap' | 'step' | 'success';

export function triggerHaptic(kind: HapticKind = 'tap', enabled = true): void {
  if (!enabled) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    if (kind === 'success') {
      navigator.vibrate([14, 30, 18]);
    } else if (kind === 'step') {
      navigator.vibrate(10);
    } else {
      navigator.vibrate(8);
    }
  } catch {
    // ignore browsers that disallow vibrate before user gesture
  }
}
