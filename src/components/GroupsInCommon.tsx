import { Link } from 'react-router-dom';
import { titleOf } from '../lib/messages';
import type { Contact } from '../lib/types';
import RoomTile from './RoomTile';

export default function GroupsInCommon({
  groups,
  onOpen,
}: {
  groups: Contact['groups'];
  onOpen?: () => void;
}) {
  return (
    <section aria-label="Groups you are both in">
      <h3 className="mb-1 font-bold">
        {groups.length === 1
          ? 'One group you are both in'
          : `${groups.length} groups you are both in`}
      </h3>
      <ul>
        {groups.map((group) => (
          <li key={group.name}>
            <Link
              to={`/chat/${group.name}`}
              state={{ came: true }}
              onClick={onOpen}
              className="hover:bg-field -mx-2 flex items-center gap-3 rounded-xl px-2 py-1.5 font-medium"
            >
              <RoomTile room={group} size={36} />
              <span dir="auto" className="truncate">
                {titleOf({ ...group, person: null })}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
