import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import { ChatProvider } from './lib/chat';
import { useSession } from './lib/session';
import LandingPage from './pages/LandingPage';
import RecoverPage from './pages/RecoverPage';
import SignInPage from './pages/SignInPage';
import WelcomePage from './pages/WelcomePage';

// Everything behind the sign-in loads when it is needed.
const ChatPage = lazy(() => import('./pages/ChatPage'));
const DiscoverPage = lazy(() => import('./pages/DiscoverPage'));
const InboxPage = lazy(() => import('./pages/InboxPage'));
const InvitePage = lazy(() => import('./pages/InvitePage'));
const SavedPage = lazy(() => import('./pages/SavedPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

export default function App() {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary at={pathname}>
      <Pages />
    </ErrorBoundary>
  );
}

function Pages() {
  return (
    <Suspense fallback={<div className="bg-side h-dvh" />}>
      <Routes>
        <Route path="/login" element={<SignInPage key="login" />} />
        <Route path="/register" element={<SignInPage key="new" isNew />} />
        <Route path="/recover" element={<RecoverPage />} />
        <Route path="/welcome" element={<WelcomePage />} />
        <Route element={<SignedIn />}>
          <Route path="/" element={<ChatPage />} />
          <Route path="/chat/:room" element={<ChatPage />} />
          <Route path="/discover" element={<DiscoverPage />} />
          <Route path="/inbox" element={<InboxPage />} />
          <Route path="/saved" element={<SavedPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/invite/:code" element={<InvitePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

/** One live connection for all pages, kept while moving between them. */
function SignedIn() {
  const { session, lastUser, notice, recoveryCode } = useSession();
  const { pathname, search } = useLocation();
  if (!session) {
    if (pathname === '/' && !notice) return <LandingPage />;
    // After signing out, the next person should not land in the settings.
    const from = pathname === '/settings' ? undefined : pathname + search;
    const state = { from, of: lastUser || undefined };
    return <Navigate to="/login" replace state={state} />;
  }
  if (recoveryCode) {
    return (
      <Navigate to="/welcome" replace state={{ from: pathname + search }} />
    );
  }
  // The key gives a different person a completely fresh start.
  return (
    <ChatProvider key={session.token} session={session}>
      {/* Inside, so that the connection and what you typed outlive a problem. */}
      <ErrorBoundary at={pathname}>
        <Outlet />
      </ErrorBoundary>
    </ChatProvider>
  );
}
