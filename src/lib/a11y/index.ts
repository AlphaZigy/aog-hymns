import { useEffect, useState } from 'react';
import { AccessibilityInfo, findNodeHandle } from 'react-native';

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

/** Tracks whether a screen reader is active, so gesture-only affordances can be replaced. */
export function useScreenReader(): boolean {
  const [on, setOn] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isScreenReaderEnabled().then((v) => {
      if (alive) setOn(v);
    });
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setOn);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  return on;
}

/**
 * Speaks a message through the screen reader.
 * Used when the reader pages to a new hymn — otherwise the change is silent and
 * a TalkBack user has no idea the content moved.
 */
export function announce(message: string): void {
  AccessibilityInfo.announceForAccessibility(message);
}

/** Moves screen-reader focus to a specific element, e.g. the new hymn's title. */
export function focusOn(ref: React.RefObject<unknown>): void {
  const node = findNodeHandle(ref.current as never);
  if (node != null) AccessibilityInfo.setAccessibilityFocus(node);
}
