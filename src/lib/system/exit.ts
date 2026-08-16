import { useCallback, useRef } from 'react';
import { Alert, BackHandler, Platform } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

/**
 * Confirms before the hardware back button closes the app.
 *
 * Mounted on the first tab only. Back from any other tab is ordinary
 * navigation — the tab navigator returns you to Hymns — and this hook stays out
 * of the way by declining to handle the press whenever there is somewhere to go
 * back to. Only the genuinely-last press, the one that would drop the user out
 * of the app mid-service, is intercepted.
 *
 * Android only: iOS has no hardware back button, and an app is never expected
 * to close itself there.
 */
export function useExitConfirmation(): void {
  const router = useRouter();
  const promptOpen = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;

      const onBackPress = () => {
        // Something to pop or a tab to return to: let the navigator have it.
        if (router.canGoBack()) return false;

        // Guard against a second press while the dialog is already up.
        if (promptOpen.current) return true;
        promptOpen.current = true;

        const dismiss = () => {
          promptOpen.current = false;
        };

        Alert.alert(
          'Close AOG Hymns?',
          'Your favourites and settings are saved.',
          [
            { text: 'Stay', style: 'cancel', onPress: dismiss },
            {
              text: 'Close',
              style: 'destructive',
              onPress: () => {
                dismiss();
                BackHandler.exitApp();
              },
            },
          ],
          { cancelable: true, onDismiss: dismiss },
        );

        return true;
      };

      const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => sub.remove();
    }, [router]),
  );
}
