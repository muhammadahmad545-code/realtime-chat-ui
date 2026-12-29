import { useChat } from '../lib/chat';
import { listNames, titleOf } from '../lib/messages';
import type { Message, RoomDetails } from '../lib/types';
import ReportForm from './ReportForm';

/** Shows a message to the people who run the group. */
export default function ReportDialog({
  message,
  room,
  onClose,
}: {
  message: Message;
  room: RoomDetails;
  onClose: () => void;
}) {
  const { me } = useChat();
  const others = room.members.filter(
    ({ user, role }) =>
      role !== 'member' &&
      user.username !== me.username &&
      user.username !== message.sender,
  );
  return (
    <ReportForm
      title="Report this message"
      text={
        others.length > 0
          ? `${listNames(others.map(({ user }) => user.name))} will see the message and your name. ${message.name} is not told about the report.`
          : `Only ${message.name} runs ${titleOf(room)}, so this report goes to them and they see your name. You can also block them or leave the group.`
      }
      question="What is wrong with it?"
      path={`/chat/messages/${message._id}/report`}
      sent="Your report was sent to the group admins"
      onClose={onClose}
    />
  );
}
