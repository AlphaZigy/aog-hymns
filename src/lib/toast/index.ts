import { create } from 'zustand';
import type { IconName } from '@/components/Icon';

/**
 * Snackbars: a short confirmation along the bottom edge, optionally with one
 * action — almost always "Undo".
 *
 * They exist for the actions whose result is otherwise invisible (copying a
 * hymn) and for the ones worth taking back (clearing favourites). A dialog
 * asks *before*; a snackbar offers a way back *after*, which is the gentler of
 * the two for anything that can be cheaply restored.
 *
 * One at a time, newest wins — unlike dialogs, which queue. A snackbar is
 * about what just happened; one describing an older action is stale.
 */

export type ToastOptions = {
  message: string;
  icon?: IconName;
  action?: { label: string; onPress: () => void };
};

export type ActiveToast = ToastOptions & { id: number; duration: number };

type State = { current: ActiveToast | null };

export const useToasts = create<State>(() => ({ current: null }));

/**
 * Long enough to read and reach. An action needs time to move a thumb to it,
 * so it stays up longer — Material's guidance is 4–10 s.
 */
export const TOAST_DURATION = { plain: 3000, withAction: 6000 } as const;

let nextId = 1;

export function showToast(options: ToastOptions): number {
  const id = nextId++;
  const duration = options.action ? TOAST_DURATION.withAction : TOAST_DURATION.plain;
  useToasts.setState({ current: { ...options, id, duration } });
  return id;
}

/** Hides the toast with this id; a newer one that has replaced it is left alone. */
export function hideToast(id: number): void {
  if (useToasts.getState().current?.id === id) useToasts.setState({ current: null });
}
