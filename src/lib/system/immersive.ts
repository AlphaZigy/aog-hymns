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
 * The bar is not gone, only out of the way: a swipe up from the bottom edge
 * brings it back temporarily. Nobody gets trapped.
 *
 * Only `setVisibilityAsync` is called. `setBehaviorAsync`, which would let us
 * request 'overlay-swipe' explicitly, is documented as supported only when
 * edge-to-edge is disabled — and this app runs edge-to-edge, so calling it just
 * logged a warning and did nothing. Android's default behaviour under
 * edge-to-edge already reveals the bar on a swipe, which is what we wanted.
 *
 * No-op on iOS, which has no equivalent and whose home indicator should not be
 * hidden.
 */
export function useImmersiveReading(enabled: boolean): void {
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android' || !enabled) return;

      NavigationBar.setVisibilityAsync('hidden').catch(() => {
        // Unsupported device or OS version: leaving the bar visible is a
        // perfectly acceptable outcome, never a crash.
      });

      return () => {
        // Always restore, including when leaving by gesture or hardware back —
        // otherwise the user lands on the hymn list with no way to navigate.
        NavigationBar.setVisibilityAsync('visible').catch(() => {});
      };
    }, [enabled]),
  );
}
