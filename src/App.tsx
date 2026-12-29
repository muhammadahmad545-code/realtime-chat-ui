import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import CallLayer, { CallBar } from './components/CallLayer';
import ErrorBoundary from './components/ErrorBoundary';
import { CallProvider } from './lib/calls';
import { ChatProvider } from './lib/chat';
import { invitedBy } from './lib/invited';
import { loadAllParts, PARTS } from './lib/lazy';
import { useSession } from './lib/session';
import LandingPage from './pages/LandingPage';
import RecoverPage from './pages/RecoverPage';
import SignInPage from './pages/SignInPage';
import WelcomePage from './pages/WelcomePage';
import YourDataPage from './pages/YourDataPage';

// Everything behind the sign-in loads when it is needed.
const BillsPage = lazy(PARTS.bills);
const ChatPage = lazy(PARTS.chat);
const DiscoverPage = lazy(PARTS.discover);
const EventsPage = lazy(PARTS.events);
const ActivityPage = lazy(PARTS.activity);
const InvitePage = lazy(PARTS.invite);
const OwnerPage = lazy(PARTS.owner);
const PersonPage = lazy(PARTS.person);
const SettingsPage = lazy(PARTS.settings);
const StarredPage = lazy(PARTS.starred);
const StatusPage = lazy(PARTS.status);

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
        <Route path="/your-data" element={<YourDataPage />} />
        <Route element={<SignedIn />}>
          <Route path="/" element={<ChatPage />} />
          <Route path="/chat/:room" element={<ChatPage />} />
          <Route path="/discover" element={<DiscoverPage />} />
          <Route path="/activity" element={<ActivityPage />} />
          <Route path="/starred" element={<StarredPage />} />
          <Route path="/status" element={<StatusPage />} />
          <Route path="/inbox" element={<Navigate to="/activity" replace />} />
          <Route path="/saved" element={<Navigate to="/starred" replace />} />
          <Route path="/bills" element={<BillsPage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/settings/:part?" element={<SettingsPage />} />
          <Route path="/owner" element={<OwnerPage />} />
          <Route path="/u/:username" element={<PersonPage />} />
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
  const signedIn = !!session;
  useEffect(() => {
    if (!signedIn) return;
    const timer = setTimeout(loadAllParts, 4000);
    return () => clearTimeout(timer);
  }, [signedIn]);
  if (!session) {
    if (pathname === '/' && !notice) return <LandingPage />;
    // After signing out, the next person should not land in the settings.
    const from = pathname.startsWith('/settings')
      ? undefined
      : pathname + search;
    const state = { from, of: lastUser || undefined };
    // Whoever opens a friend's link for the first time has no account yet.
    const isNew = !lastUser && !notice && !!invitedBy(from);
    return (
      <Navigate to={isNew ? '/register' : '/login'} replace state={state} />
    );
  }
  if (recoveryCode) {
    return (
      <Navigate to="/welcome" replace state={{ from: pathname + search }} />
    );
  }
  // The key gives a different person a completely fresh start.
  return (
    <ChatProvider key={session.token} session={session}>
      <CallProvider>
        <div className="flex h-dvh flex-col">
          <CallBar />
          <div className="min-h-0 flex-1">
            {/* Inside, so that the connection and what you typed outlive a problem. */}
            <ErrorBoundary at={pathname}>
              <Outlet />
            </ErrorBoundary>
          </div>
        </div>
        <CallLayer />
      </CallProvider>
    </ChatProvider>
  );
}
