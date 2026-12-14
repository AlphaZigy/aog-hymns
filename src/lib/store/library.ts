import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { kvStorage } from '../db/user-db';

export type Recent = { songId: string; title: string; number: string; at: number };

type LibraryState = {
  /**
   * A Set, not an array. `has()` is O(1) and — combined with a selector that
   * reads a single id — means toggling one favourite re-renders one row rather
   * than the whole list.
   */
  favourites: Set<string>;
  recents: Recent[];
  toggleFavourite: (songId: string) => void;
  clearFavourites: () => void;
  /** Puts back a set taken earlier — what "Undo" after clearing runs. */
  restoreFavourites: (favourites: Set<string>) => void;
  noteVisit: (song: { id: string; title: string; number: string }) => void;
  clearRecents: () => void;
  restoreRecents: (recents: Recent[]) => void;
};

const MAX_RECENTS = 12;

export const useLibrary = create<LibraryState>()(
  persist(
    (set) => ({
      favourites: new Set<string>(),
      recents: [],

      // Idempotent by construction: no lock, no dropped taps. The previous
      // version guarded this with a mutex that silently swallowed fast presses.
      toggleFavourite: (songId) =>
        set((s) => {
          const next = new Set(s.favourites);
          if (!next.delete(songId)) next.add(songId);
          return { favourites: next };
        }),

      clearFavourites: () => set({ favourites: new Set() }),

      // Merged rather than replaced: anything favourited between the clear and
      // the undo is kept as well.
      restoreFavourites: (previous) =>
        set((s) => ({ favourites: new Set([...previous, ...s.favourites]) })),

      noteVisit: (song) =>
        set((s) => ({
          recents: [
            { songId: song.id, title: song.title, number: song.number, at: Date.now() },
            ...s.recents.filter((r) => r.songId !== song.id),
          ].slice(0, MAX_RECENTS),
        })),

      clearRecents: () => set({ recents: [] }),

      restoreRecents: (previous) =>
        set((s) => {
          const fresh = new Set(s.recents.map((r) => r.songId));
          return {
            recents: [...s.recents, ...previous.filter((r) => !fresh.has(r.songId))].slice(
              0,
              MAX_RECENTS,
            ),
          };
        }),
    }),
    {
      name: 'library',
      storage: createJSONStorage(() => kvStorage, {
        // A Set does not survive JSON on its own.
        replacer: (_key, value) => (value instanceof Set ? { __set: [...value] } : value),
        reviver: (_key, value) => {
          if (value && typeof value === 'object' && '__set' in value) {
            return new Set((value as { __set: string[] }).__set);
          }
          return value;
        },
      }),
      version: 1,
      // Only favourites and recents are persisted; the actions are not state.
      partialize: (s) => ({ favourites: s.favourites, recents: s.recents }),
    },
  ),
);

/**
 * Subscribe to exactly one song's favourite status.
 * This is the hook list rows use, and the reason a heart tap costs one render.
 */
export const useIsFavourite = (songId: string): boolean =>
  useLibrary((s) => s.favourites.has(songId));
