import { useEffect } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import Home from '../components/Home';
import RoomList from '../components/RoomList';
import RoomView from '../components/RoomView';
import Shell from '../components/Shell';
import { useChat } from '../lib/chat';
import { isDirect, titleOf, toAddress } from '../lib/messages';

/** Your chats, and the open one next to them. A phone shows one at a time. */
export default function ChatPage() {
  const { room } = useParams();
  const { rooms, setLastChat } = useChat();
  const name = room && (isDirect(room) ? room : toAddress(room));
  const known = rooms?.find((r) => r.name === name);
  const title = known
    ? titleOf(known)
    : name && (isDirect(name) ? 'New message' : 'Group');

  useEffect(() => {
    if (name) setLastChat(name);
  }, [name, setLastChat]);

  if (room && name !== room) {
    return <Navigate to={name ? `/chat/${name}` : '/'} replace />;
  }
  return (
    <Shell title={title || 'Chats'} hideNavOnPhone={!!name}>
      <div className="flex h-full">
        <div
          className={`border-line w-full shrink-0 md:block md:w-[288px] md:border-r lg:w-[320px] ${name ? 'hidden' : ''}`}
        >
          <RoomList current={name} />
        </div>
        <main className={`min-w-0 flex-1 ${name ? '' : 'max-md:hidden'}`}>
          {name ? <RoomView key={name} name={name} /> : <Home />}
        </main>
      </div>
    </Shell>
  );
}
