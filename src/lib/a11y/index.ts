import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Tracks the OS "reduce motion" setting.
 * The reader uses this to cut between hymns instead of sliding, and to skip the
 * favourite icon's scale animation.
 */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      if (alive) setReduce(v);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  return reduce;
}

/**
 * Speaks a message through the screen reader.
 * Used when the reader pages to a new hymn — otherwise the change is silent and
 * a TalkBack user has no idea the content moved.
 */
export function announce(message: string): void {
  AccessibilityInfo.announceForAccessibility(message);
}
