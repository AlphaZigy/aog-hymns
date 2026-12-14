import { create } from 'zustand';
import type { IconName } from '@/components/Icon';

/**
 * The app's own replacement for `Alert.alert`.
 *
 * The system alert cannot be themed: on Android it arrives as a square
 * Material box in the platform's colours, which sat badly against the rest of
 * the app in both themes. This keeps the same shape of call — a title, a
 * message and a list of buttons — and can be raised from anywhere, including
 * plain modules like `exit.ts` that have no component to render from.
 * `DialogHost`, mounted once at the root, draws whatever is at the front of
 * the queue.
 */

export type DialogButton = {
  text: string;
  /**
   * 'cancel' is what back and a tap outside the card run. 'destructive' paints
   * the button, and the dialog's icon, in the danger colour.
   */
  style?: 'default' | 'cancel' | 'destructive';
  /** Shown beside the label in a sheet. Ignored by an alert. */
  icon?: IconName;
  onPress?: () => void;
};

export type DialogOptions = {
  /**
   * 'alert' (the default) is a centred card that asks a question. 'sheet'
   * rises from the bottom edge with a list of actions — the thumb-reach home
   * for secondary options that would otherwise crowd a screen's bars.
   */
  presentation?: 'alert' | 'sheet';
  title: string;
  message?: string;
  icon?: IconName;
  buttons?: DialogButton[];
  /** Whether back and a tap outside the card close the dialog. Defaults to true. */
  cancelable?: boolean;
  /** Runs when the dialog is dismissed without a button and has no cancel button to run instead. */
  onDismiss?: () => void;
};

export type QueuedDialog = DialogOptions & { id: number; buttons: DialogButton[] };

type State = { queue: QueuedDialog[] };

export const useDialogs = create<State>(() => ({ queue: [] }));

let nextId = 1;

/**
 * Queues rather than replaces: a dialog raised while another is up waits its
 * turn, as the system alert does, instead of silently discarding the first.
 */
export function showDialog(options: DialogOptions): number {
  const id = nextId++;
  const buttons = options.buttons?.length ? options.buttons : [{ text: 'OK' }];
  useDialogs.setState((s) => ({ queue: [...s.queue, { ...options, buttons, id }] }));
  return id;
}

/**
 * Removes a dialog and runs the handler for how it was closed: the button
 * pressed, or — for back and a tap outside — its cancel button, else
 * `onDismiss`. A dialog already resolved is ignored, so a second tap that lands
 * during the closing animation cannot run a handler twice.
 */
export function resolveDialog(id: number, button?: DialogButton): void {
  const dialog = useDialogs.getState().queue.find((d) => d.id === id);
  if (!dialog) return;
  useDialogs.setState((s) => ({ queue: s.queue.filter((d) => d.id !== id) }));

  if (button) {
    button.onPress?.();
    return;
  }
  const cancel = dialog.buttons.find((b) => b.style === 'cancel');
  if (cancel) cancel.onPress?.();
  else dialog.onDismiss?.();
}
