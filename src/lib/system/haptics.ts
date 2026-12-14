import * as Haptics from 'expo-haptics';

/**
 * The app's vocabulary of physical feedback.
 *
 * Used for the presses that change something — a favourite, a setting, a page
 * turn — not for every tap: on both platforms a buzz on plain navigation reads
 * as noise. Every call is fire-and-forget; a device without a vibration motor
 * rejects, and that must never surface as an error.
 */
const ignore = () => {};

export const haptics = {
  /** A choice among options: a chip, a switch, the next hymn. */
  select: () => void Haptics.selectionAsync().catch(ignore),
  /** A light physical "click" for a toggle with a visible result. */
  tap: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(ignore),
  /** Something was done that the user cannot see happen — e.g. a copy. */
  success: () =>
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(ignore),
  /** A destructive action has just been carried out. */
  warn: () =>
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(ignore),
};
