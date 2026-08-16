import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import * as NavigationBar from 'expo-navigation-bar';

/**
 * Hides Android's on-screen navigation buttons for the whole app.
 *
 * This started out scoped to the reader, on the reasoning that browsing and
 * settings genuinely need the system buttons. In practice they were a nuisance
 * everywhere: the app is used one-handed in a pew, and the buttons sat directly
 * under the tab bar competing for the same thumb.
 *
 * The bar is out of the way, not gone — a swipe up from the bottom edge brings
 * it back, and Android hides it again on its own a moment later. Nobody is ever
 * trapped, and the app's own back affordances (the tab bar, the reader's back
 * button, hardware back) all keep working while it is hidden.
 *
 * Mounted once at the root rather than per screen, so moving between hymns and
 * lists never makes the bar flicker in and out.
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
export function useHideSystemBars(enabled: boolean): void {
  useEffect(() => {
    if (Platform.OS !== 'android') return;

    // Unsupported device or OS version: leaving the bar visible is a perfectly
    // acceptable outcome, never a crash.
    const apply = () => {
      NavigationBar.setVisibilityAsync(enabled ? 'hidden' : 'visible').catch(() => {});
    };

    apply();

    // Android restores the bar when the app goes to the background, and after
    // the user swipes it up. Re-applying on the way back keeps the setting
    // honest without fighting a deliberate swipe while the app is in front.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') apply();
    });

    return () => {
      sub.remove();
      // Restore on unmount so the buttons never stay hidden outside the app.
      if (enabled) NavigationBar.setVisibilityAsync('visible').catch(() => {});
    };
  }, [enabled]);
}
