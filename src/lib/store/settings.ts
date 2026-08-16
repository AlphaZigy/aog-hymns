import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { kvStorage } from '../db/user-db';
import type { ReadingSize } from '../theme/tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

type SettingsState = {
  theme: ThemePreference;
  readingSize: ReadingSize;
  keepScreenOn: boolean;
  showVerseNumbers: boolean;
  hideSystemBars: boolean;
  setTheme: (v: ThemePreference) => void;
  setReadingSize: (v: ReadingSize) => void;
  setKeepScreenOn: (v: boolean) => void;
  setShowVerseNumbers: (v: boolean) => void;
  setHideSystemBars: (v: boolean) => void;
  reset: () => void;
};

const defaults = {
  theme: 'system' as ThemePreference,
  readingSize: 'medium' as ReadingSize,
  keepScreenOn: true,
  showVerseNumbers: true,
  hideSystemBars: true,
};

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...defaults,
      setTheme: (theme) => set({ theme }),
      setReadingSize: (readingSize) => set({ readingSize }),
      setKeepScreenOn: (keepScreenOn) => set({ keepScreenOn }),
      setShowVerseNumbers: (showVerseNumbers) => set({ showVerseNumbers }),
      setHideSystemBars: (hideSystemBars) => set({ hideSystemBars }),
      reset: () => set(defaults),
    }),
    {
      name: 'settings',
      // Synchronous storage, so state is already correct on the first render.
      storage: createJSONStorage(() => kvStorage),
      version: 2,
      /**
       * v1 called this `immersiveReading`, when it only applied to the reader.
       * Carry the choice across rather than letting a renamed key silently
       * discard every other setting alongside it.
       */
      migrate: (persisted, from) => {
        const state = { ...(persisted as Record<string, unknown>) };
        if (from < 2 && 'immersiveReading' in state) {
          state.hideSystemBars = state.immersiveReading;
          delete state.immersiveReading;
        }
        return state as SettingsState;
      },
    },
  ),
);
