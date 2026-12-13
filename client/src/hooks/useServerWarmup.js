import { useCallback, useEffect, useRef, useState } from 'react';
import { wakeServer } from '../services/serverWarmup';

export function useServerWarmup() {
  const [serverState, setServerState] = useState('idle');
  const mountedRef = useRef(true);
  const readyTimerRef = useRef(null);

  const runWarmup = useCallback(async (force = false) => {
    clearTimeout(readyTimerRef.current);
    let shownWaking = false;
    const slowTimer = setTimeout(() => {
      if (!mountedRef.current) return;
      shownWaking = true;
      setServerState('waking');
    }, 1200);

    const res = await wakeServer({ force });
    clearTimeout(slowTimer);

    if (!mountedRef.current) return;
    if (res.ok) {
      if (shownWaking) {
        setServerState('ready');
        readyTimerRef.current = setTimeout(() => {
          if (mountedRef.current) setServerState('idle');
        }, 3000);
      } else {
        setServerState('idle');
      }
    } else {
      setServerState('offline');
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const initTimer = setTimeout(() => {
      if (mountedRef.current) runWarmup(false);
    }, 0);

    function onApiWarming(e) {
      const attempt = Number(e?.detail?.attempt || 0);
      if (attempt > 0) {
        clearTimeout(readyTimerRef.current);
        setServerState('waking');
      } else {
        setServerState((prev) => (prev === 'waking' ? 'idle' : prev));
      }
    }

    window.addEventListener('sprint-retro:api-warming', onApiWarming);
    return () => {
      mountedRef.current = false;
      clearTimeout(initTimer);
      clearTimeout(readyTimerRef.current);
      window.removeEventListener('sprint-retro:api-warming', onApiWarming);
    };
  }, [runWarmup]);

  const retryWarmup = useCallback(() => runWarmup(true), [runWarmup]);

  return { serverState, retryWarmup };
}
