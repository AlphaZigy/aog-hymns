import { useCallback } from 'react';
import { Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as NavigationBar from 'expo-navigation-bar';

/**
 * Hides Android's on-screen navigation buttons while a hymn is open.
 *
 * Reading a hymn is the one place in the app where the system buttons are pure
 * distraction — there is nothing to navigate to, and they eat the bottom of the
 * page. Everywhere else they stay put, because browsing and settings genuinely
 * need them.
 *
 * `overlay-swipe` means the bar is not gone, only out of the way: a swipe up
 * from the bottom edge brings it back temporarily, then it retreats. Nobody
 * gets trapped.
 *
 * No-op on iOS, which has no equivalent and whose home indicator should not be
 * hidden. Visibility control is one of the few navigation-bar APIs that still
 * works with edge-to-edge enabled — the colour APIs do not.
 */
export function useImmersiveReading(enabled: boolean): void {
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android' || !enabled) return;

      let cancelled = false;
      const apply = async () => {
        try {
          await NavigationBar.setBehaviorAsync('overlay-swipe');
          if (!cancelled) await NavigationBar.setVisibilityAsync('hidden');
        } catch {
          // Unsupported device or OS version: leaving the bar visible is a
          // perfectly acceptable outcome, never a crash.
        }
      };
      void apply();

      return () => {
        cancelled = true;
        // Always restore, including when leaving by gesture or hardware back —
        // otherwise the user lands on the hymn list with no way to navigate.
        NavigationBar.setVisibilityAsync('visible').catch(() => {});
      };
    }, [enabled]),
  );
}
