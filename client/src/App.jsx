import { useEffect, useState } from 'react';
import AuthPage from './components/AuthPage.jsx';
import TransactionsPage from './components/TransactionsPage.jsx';
import { getCurrentUser } from './services/authApi.js';

const tokenStorageKey = 'fintrack.accessToken';

export default function App() {
  const [session, setSession] = useState({ status: 'checking', token: null, user: null });

  useEffect(() => {
    let isMounted = true;
    const token = window.sessionStorage.getItem(tokenStorageKey);

    if (!token) {
      setSession({ status: 'signed-out', token: null, user: null });
      return () => { isMounted = false; };
    }

    getCurrentUser(token)
      .then(({ user }) => {
        if (isMounted) setSession({ status: 'signed-in', token, user });
      })
      .catch(() => {
        window.sessionStorage.removeItem(tokenStorageKey);
        if (isMounted) setSession({ status: 'signed-out', token: null, user: null });
      });

    return () => { isMounted = false; };
  }, []);

  function handleAuthenticated(result) {
    window.sessionStorage.setItem(tokenStorageKey, result.token);
    setSession({ status: 'signed-in', token: result.token, user: result.user });
  }

  function handleSignOut() {
    window.sessionStorage.removeItem(tokenStorageKey);
    setSession({ status: 'signed-out', token: null, user: null });
  }

  if (session.status === 'checking') {
    return (
      <main className="page-shell page-shell--centered">
        <p className="loading-message" role="status">Checking your session…</p>
      </main>
    );
  }

  if (session.status === 'signed-out') {
    return <AuthPage onAuthenticated={handleAuthenticated} />;
  }

  return <TransactionsPage token={session.token} user={session.user} onSignOut={handleSignOut} />;
}
