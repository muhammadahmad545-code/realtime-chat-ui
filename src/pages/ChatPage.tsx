import { useEffect } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import ChatPicture from '../components/ChatPicture';
import RoomList from '../components/RoomList';
import RoomView from '../components/RoomView';
import { useChat } from '../lib/chat';
import { toRoomName } from '../lib/messages';

/** Rooms on the left, the open room on the right. A phone shows one at a time. */
export default function ChatPage() {
  const { room } = useParams();
  const { rooms } = useChat();
  const name = room && toRoomName(room);
  const unread = rooms?.reduce((sum, r) => sum + r.unread, 0) ?? 0;

  useEffect(() => {
    const title = name ? `#${name} · Realtime Chat` : 'Realtime Chat';
    document.title = unread
      ? `(${unread > 99 ? '99+' : unread}) ${title}`
      : title;
    return () => {
      document.title = 'Realtime Chat';
    };
  }, [name, unread]);

  if (room && name !== room) {
    return <Navigate to={name ? `/chat/${name}` : '/'} replace />;
  }
  return (
    <div className="flex h-dvh">
      <div
        className={`border-line w-full shrink-0 md:block md:w-76 md:border-r ${name ? 'hidden' : ''}`}
      >
        <RoomList current={name} />
      </div>
      <main className={`min-w-0 flex-1 ${name ? '' : 'hidden md:block'}`}>
        {name ? (
          <RoomView key={name} room={name} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <ChatPicture className="bg-tint mb-6 w-96 max-w-full rounded-3xl p-8" />
            <p className="text-xl font-bold">Pick a room to start chatting</p>
            <p className="text-soft mt-1 max-w-sm">
              Rooms are open to everyone with an account. To make a new one,
              type its name on the left.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
