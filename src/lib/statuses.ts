import { useSyncExternalStore } from 'react';
import type { PersonStatuses, User } from './types';

export const isUnseen = ({ items }: PersonStatuses) =>
  items.some((item) => !item.seen);

/** Those of others: first the ones with something you have not seen. */
export const othersFirst = (statuses: PersonStatuses[]) =>
  statuses
    .filter(({ mine }) => !mine)
    .toSorted((a, b) => Number(isUnseen(b)) - Number(isUnseen(a)));

/** Where to begin: at the first one you have not seen. */
export const beginAt = ({ items }: PersonStatuses) =>
  (items.find((item) => !item.seen) ?? items[0]!)._id;

/** The one to show. When it is gone, the next one takes its place, else the last. */
export const itemAt = ({ items }: PersonStatuses, id: string) =>
  // Ids begin with the time, so a later one is always higher.
  items.find((item) => item._id >= id) ?? items.at(-1)!;

/** Long enough to read it. */
export const secondsFor = ({ text }: { text: string }) =>
  Math.min(20, 5 + text.length / 18);

const onChange = (change: () => void) => {
  document.addEventListener('visibilitychange', change);
  return () => document.removeEventListener('visibilitychange', change);
};
/** Is the page on screen? */
export const usePageVisible = () =>
  useSyncExternalStore(onChange, () => document.visibilityState === 'visible');

/** Someone changed their name or picture. */
export const withProfile = (
  statuses: PersonStatuses[],
  now: User,
): PersonStatuses[] => {
  const fresh = (user: User) => (user.username === now.username ? now : user);
  return statuses.map((one) => ({
    ...one,
    user: fresh(one.user),
    items: one.items.map((item) => ({
      ...item,
      seenBy:
        item.seenBy?.map((seen) => ({ ...seen, user: fresh(seen.user) })) ??
        null,
    })),
  }));
};
