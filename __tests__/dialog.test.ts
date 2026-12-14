/**
 * @jest-environment node
 */
import { resolveDialog, showDialog, useDialogs } from '@/lib/dialog';

const front = () => useDialogs.getState().queue[0];

describe('dialogs', () => {
  beforeEach(() => useDialogs.setState({ queue: [] }));

  it('gives a dialog with no buttons a single OK', () => {
    showDialog({ title: 'No browser found' });
    expect(front()?.buttons).toEqual([{ text: 'OK' }]);
  });

  it('queues a second dialog behind the first rather than replacing it', () => {
    showDialog({ title: 'First' });
    showDialog({ title: 'Second' });
    expect(useDialogs.getState().queue.map((d) => d.title)).toEqual(['First', 'Second']);
  });

  it('runs the pressed button and brings the next dialog forward', () => {
    const onClose = jest.fn();
    const onStay = jest.fn();
    const buttons = [
      { text: 'Stay', style: 'cancel' as const, onPress: onStay },
      { text: 'Close', style: 'destructive' as const, onPress: onClose },
    ];
    const id = showDialog({ title: 'Close AOG Hymns?', buttons });
    showDialog({ title: 'Next' });

    resolveDialog(id, buttons[1]);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onStay).not.toHaveBeenCalled();
    expect(front()?.title).toBe('Next');
  });

  it('treats back or a tap outside as the cancel button', () => {
    const onCancel = jest.fn();
    const onDismiss = jest.fn();
    const id = showDialog({
      title: 'Clear favourites?',
      buttons: [{ text: 'Cancel', style: 'cancel', onPress: onCancel }, { text: 'Clear all' }],
      onDismiss,
    });

    resolveDialog(id);

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('falls back to onDismiss when there is no cancel button', () => {
    const onDismiss = jest.fn();
    const id = showDialog({ title: 'No browser found', onDismiss });
    resolveDialog(id);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('runs a handler once, however many times the dialog is closed', () => {
    const onPress = jest.fn();
    const button = { text: 'Close', onPress };
    const id = showDialog({ title: 'Twice', buttons: [button] });

    resolveDialog(id, button);
    resolveDialog(id, button);

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(useDialogs.getState().queue).toEqual([]);
  });
});

describe('sheets', () => {
  beforeEach(() => useDialogs.setState({ queue: [] }));

  it('shares the dialog queue, so back and outside taps behave the same', () => {
    const onCancel = jest.fn();
    const id = showDialog({
      presentation: 'sheet',
      title: 'Hymn 60',
      buttons: [
        { text: 'Share', icon: 'share' },
        { text: 'Cancel', style: 'cancel', onPress: onCancel },
      ],
    });
    expect(front()?.presentation).toBe('sheet');

    resolveDialog(id);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(front()).toBeUndefined();
  });
});
