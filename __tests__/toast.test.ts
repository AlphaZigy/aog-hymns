/**
 * @jest-environment node
 */
import { hideToast, showToast, TOAST_DURATION, useToasts } from '@/lib/toast';

const current = () => useToasts.getState().current;

describe('toasts', () => {
  beforeEach(() => useToasts.setState({ current: null }));

  it('replaces rather than queues: the newest action is the one described', () => {
    showToast({ message: 'Hymn copied' });
    showToast({ message: 'Saved to Favourites' });
    expect(current()?.message).toBe('Saved to Favourites');
  });

  it('stays up longer when it offers an action, so there is time to reach it', () => {
    showToast({ message: 'Hymn copied' });
    expect(current()?.duration).toBe(TOAST_DURATION.plain);

    showToast({ message: 'Favourites cleared', action: { label: 'Undo', onPress: () => {} } });
    expect(current()?.duration).toBe(TOAST_DURATION.withAction);
    expect(TOAST_DURATION.withAction).toBeGreaterThanOrEqual(4000);
  });

  it('does not let an old timer hide a newer toast', () => {
    const first = showToast({ message: 'First' });
    showToast({ message: 'Second' });
    hideToast(first);
    expect(current()?.message).toBe('Second');
  });

  it('hides its own toast', () => {
    const id = showToast({ message: 'Only' });
    hideToast(id);
    expect(current()).toBeNull();
  });
});
