import type { ComponentProps } from 'react';
import type Avatar from './Avatar';
import StatusAvatar from './StatusAvatar';
import { useStatusViewer } from './useStatusViewer';

/** Someone's picture on their profile. While they have a status, it opens that. */
export default function PersonPicture(props: ComponentProps<typeof Avatar>) {
  const { has, show, viewer } = useStatusViewer();
  const { name, username } = props.user;
  const picture = <StatusAvatar {...props} />;
  if (!has(username)) return picture;
  return (
    <>
      <button
        className="shrink-0 rounded-full transition hover:brightness-95"
        aria-label={`Status of ${name}`}
        data-tip="See the status"
        onClick={() => show(username)}
      >
        {picture}
      </button>
      {viewer}
    </>
  );
}
