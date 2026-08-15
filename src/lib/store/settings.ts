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
  immersiveReading: boolean;
  hasSeenReaderHint: boolean;
  setTheme: (v: ThemePreference) => void;
  setReadingSize: (v: ReadingSize) => void;
  setKeepScreenOn: (v: boolean) => void;
  setShowVerseNumbers: (v: boolean) => void;
  setImmersiveReading: (v: boolean) => void;
  markReaderHintSeen: () => void;
  reset: () => void;
};

const defaults = {
  theme: 'system' as ThemePreference,
  readingSize: 'medium' as ReadingSize,
  keepScreenOn: true,
  showVerseNumbers: true,
  immersiveReading: true,
  hasSeenReaderHint: false,
};

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...defaults,
      setTheme: (theme) => set({ theme }),
      setReadingSize: (readingSize) => set({ readingSize }),
      setKeepScreenOn: (keepScreenOn) => set({ keepScreenOn }),
      setShowVerseNumbers: (showVerseNumbers) => set({ showVerseNumbers }),
      setImmersiveReading: (immersiveReading) => set({ immersiveReading }),
      markReaderHintSeen: () => set({ hasSeenReaderHint: true }),
      reset: () => set(defaults),
    }),
    {
      name: 'settings',
      // Synchronous storage, so state is already correct on the first render.
      storage: createJSONStorage(() => kvStorage),
      version: 1,
    },
  ),
);
