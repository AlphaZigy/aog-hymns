/**
 * @jest-environment node
 */
import { useLibrary } from '@/lib/store/library';

// The store persists through expo-sqlite; the persistence path is not what is
// under test here, so it is replaced with an in-memory map.
jest.mock('@/lib/db/user-db', () => {
  const mem = new Map<string, string>();
  return {
    kvStorage: {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    },
  };
});

const reset = () => useLibrary.setState({ favourites: new Set(), recents: [] });

describe('favourites', () => {
  beforeEach(reset);

  it('adds on first toggle and removes on second', () => {
    const { toggleFavourite } = useLibrary.getState();

    toggleFavourite('aog-hymnal:60');
    expect(useLibrary.getState().favourites.has('aog-hymnal:60')).toBe(true);

    toggleFavourite('aog-hymnal:60');
    expect(useLibrary.getState().favourites.has('aog-hymnal:60')).toBe(false);
  });

  /**
   * The previous implementation guarded writes with a ref-based mutex that
   * returned early while a write was in flight, so a fast double-tap was
   * silently dropped. Every toggle must land.
   */
  it('never drops a rapid sequence of toggles', () => {
    const { toggleFavourite } = useLibrary.getState();
    for (let i = 0; i < 9; i++) toggleFavourite('aog-hymnal:1');
    // Odd number of toggles ⇒ present.
    expect(useLibrary.getState().favourites.has('aog-hymnal:1')).toBe(true);
  });

  it('keeps entries independent', () => {
    const { toggleFavourite } = useLibrary.getState();
    toggleFavourite('a');
    toggleFavourite('b');
    toggleFavourite('a');
    const favs = useLibrary.getState().favourites;
    expect([...favs]).toEqual(['b']);
  });

  it('preserves insertion order, which the Favourites screen relies on', () => {
    const { toggleFavourite } = useLibrary.getState();
    toggleFavourite('first');
    toggleFavourite('second');
    toggleFavourite('third');
    expect([...useLibrary.getState().favourites]).toEqual(['first', 'second', 'third']);
  });

  it('replaces the Set rather than mutating it, so selectors re-run', () => {
    const before = useLibrary.getState().favourites;
    useLibrary.getState().toggleFavourite('x');
    expect(useLibrary.getState().favourites).not.toBe(before);
  });

  it('clears everything', () => {
    const { toggleFavourite, clearFavourites } = useLibrary.getState();
    toggleFavourite('a');
    toggleFavourite('b');
    clearFavourites();
    expect(useLibrary.getState().favourites.size).toBe(0);
  });
});

describe('recently read', () => {
  beforeEach(reset);

  const song = (n: string) => ({ id: `aog-hymnal:${n}`, title: `Hymn ${n}`, number: n });

  it('puts the most recent first', () => {
    const { noteVisit } = useLibrary.getState();
    noteVisit(song('1'));
    noteVisit(song('2'));
    expect(useLibrary.getState().recents[0]?.songId).toBe('aog-hymnal:2');
  });

  it('moves a repeat visit to the front instead of duplicating it', () => {
    const { noteVisit } = useLibrary.getState();
    noteVisit(song('1'));
    noteVisit(song('2'));
    noteVisit(song('1'));
    const recents = useLibrary.getState().recents;
    expect(recents).toHaveLength(2);
    expect(recents[0]?.songId).toBe('aog-hymnal:1');
  });

  it('is bounded so it cannot grow without limit', () => {
    const { noteVisit } = useLibrary.getState();
    for (let i = 0; i < 40; i++) noteVisit(song(String(i)));
    expect(useLibrary.getState().recents.length).toBeLessThanOrEqual(12);
  });
});

describe('undo after clearing', () => {
  beforeEach(reset);

  it('puts cleared favourites back', () => {
    const { toggleFavourite, clearFavourites, restoreFavourites } = useLibrary.getState();
    toggleFavourite('aog-hymnal:1');
    toggleFavourite('aog-hymnal:2');
    const before = useLibrary.getState().favourites;

    clearFavourites();
    restoreFavourites(before);

    expect([...useLibrary.getState().favourites]).toEqual(['aog-hymnal:1', 'aog-hymnal:2']);
  });

  it('keeps a favourite added between the clear and the undo', () => {
    const { toggleFavourite, clearFavourites, restoreFavourites } = useLibrary.getState();
    toggleFavourite('aog-hymnal:1');
    const before = useLibrary.getState().favourites;

    clearFavourites();
    toggleFavourite('aog-hymnal:9');
    restoreFavourites(before);

    const after = useLibrary.getState().favourites;
    expect(after.has('aog-hymnal:1')).toBe(true);
    expect(after.has('aog-hymnal:9')).toBe(true);
  });

  it('puts cleared history back, after anything opened since', () => {
    const { noteVisit, clearRecents, restoreRecents } = useLibrary.getState();
    noteVisit({ id: 'aog-hymnal:1', title: 'One', number: '1' });
    noteVisit({ id: 'aog-hymnal:2', title: 'Two', number: '2' });
    const before = useLibrary.getState().recents;

    clearRecents();
    noteVisit({ id: 'aog-hymnal:3', title: 'Three', number: '3' });
    restoreRecents(before);

    expect(useLibrary.getState().recents.map((r) => r.songId)).toEqual([
      'aog-hymnal:3',
      'aog-hymnal:2',
      'aog-hymnal:1',
    ]);
  });
});
