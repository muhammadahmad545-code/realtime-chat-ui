/** Who or what a link from a friend is about, to say so before someone signs in. */
export function invitedBy(from: unknown): string | null {
  if (typeof from !== 'string') return null;
  if (from.startsWith('/invite/')) return 'You are invited to a group';
  // Only what can be a username, because anyone can write anything into a link.
  const username = /^\/u\/([\w.-]{3,20})$/.exec(from)?.[1];
  return username ? `@${username} wants to chat with you` : null;
}
