import { useEffect } from 'react';

export function useWakeLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      return;
    }

    let sentinel: any = null;
    let active = true;

    const requestLock = async () => {
      try {
        if (!active || document.visibilityState !== 'visible') return;
        sentinel = await (navigator as any).wakeLock.request('screen');
      } catch {
        // Ignore browser/battery-saver denials
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        requestLock();
      }
    };

    requestLock();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (sentinel && typeof sentinel.release === 'function') {
        sentinel.release().catch(() => {});
      }
    };
  }, [enabled]);
}
