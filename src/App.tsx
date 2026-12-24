import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ChatProvider } from './lib/chat';
import { useSession } from './lib/session';
import ChatPage from './pages/ChatPage';
import SignInPage from './pages/SignInPage';

export default function App() {
  const chat = (
    <NeedsSignIn>
      <ChatPage />
    </NeedsSignIn>
  );
  return (
    <Routes>
      <Route path="/login" element={<SignInPage key="login" />} />
      <Route path="/register" element={<SignInPage key="new" isNew />} />
      <Route path="/" element={chat} />
      <Route path="/chat/:room" element={chat} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function NeedsSignIn({ children }: { children: ReactNode }) {
  const { session } = useSession();
  const { pathname } = useLocation();
  if (!session) {
    return <Navigate to="/login" replace state={{ from: pathname }} />;
  }
  // The key gives a different person a completely fresh start.
  return (
    <ChatProvider key={session.token} session={session}>
      {children}
    </ChatProvider>
  );
}
