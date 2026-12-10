import { useCallback, useEffect, useRef } from 'react';
import { useBlocker } from 'react-router-dom';
import { useConfirm } from '../components/Overlays';

/**
 * Asks "Leave without saving?" when navigating away from a dirty form.
 * Returns `release()`: call it right before navigating after a successful save.
 */
export function useUnsavedGuard(dirty) {
  const confirm = useConfirm();
  const released = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && !released.current && currentLocation.pathname !== nextLocation.pathname
  );

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    confirm({
      title: 'Leave without saving?',
      body: "What you've typed on this form will be lost.",
      confirmText: 'Leave',
      cancelText: 'Stay here',
      tone: 'critical',
    }).then((ok) => (ok ? blocker.proceed() : blocker.reset()));
  }, [blocker, confirm]);

  useEffect(() => {
    if (!dirty) return;
    const h = (e) => {
      if (released.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  return useCallback(() => {
    released.current = true;
  }, []);
}
