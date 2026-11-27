import { useEffect, useState } from 'react';

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  const result = response.status === 204 ? {} : await response.json();
  if (!response.ok) {
    throw new Error(result.error || 'The request could not be completed.');
  }
  return result;
}

// NFR-05, FR-10: Authentication gates composed Resident Management screens; passwords stay input-only.
export default function AuthenticationApp({ children }) {
  const resetToken = new URLSearchParams(window.location.search).get('token');
  const [mode, setMode] = useState(resetToken ? 'reset-password' : 'loading');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (resetToken) {
      return;
    }
    requestJson('/api/auth/sign-in')
      .then(({ authenticated }) => setMode(authenticated ? 'signed-in' : 'sign-in'))
      .catch((error) => {
        setMessage(error.message);
        setMode('sign-in');
      });
  }, [resetToken]);

  async function submit(event, endpoint, payload, onSuccess) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const result = await requestJson(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onSuccess(result);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'loading') {
    return <main className="auth-shell"><p role="status">Checking sign-in…</p></main>;
  }

  if (mode === 'signed-in') {
    return (
      <main className="auth-shell">
        <section className={`auth-card${children ? ' resident-auth-card' : ''}`} aria-labelledby="signed-in-title">
          <header className="app-shell-header">
            <div>
              <p className="eyebrow">Hostel Management System</p>
              <h1 id="signed-in-title">{children ? 'Warden Dashboard' : 'You are signed in'}</h1>
            </div>
            <button
              className="sign-out-button"
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setMessage('');
                try {
                  await requestJson('/api/auth/sign-out', { method: 'POST' });
                  setMode('sign-in');
                } catch (error) {
                  setMessage(error.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Sign out
            </button>
          </header>
          {!children && <p className="muted">Authentication foundation is ready. Other product features are not part of this slice.</p>}
          {message && <p className="notice error" role="alert">{message}</p>}
          {children}
        </section>
      </main>
    );
  }

  if (mode === 'reset-password') {
    return (
      <main className="auth-shell">
        <section className="auth-card" aria-labelledby="reset-title">
          <p className="eyebrow">Hostel Management System</p>
          <h1 id="reset-title">Set a new password</h1>
          <form onSubmit={(event) => submit(
            event,
            '/api/auth/reset-password',
            { token: resetToken, password: event.currentTarget.elements.password.value },
            () => {
              window.history.replaceState({}, '', '/');
              setMode('sign-in');
              setMessage('Password reset. Sign in with the new password.');
            },
          )}>
            <label htmlFor="new-password">New password</label>
            <input id="new-password" name="password" type="password" autoComplete="new-password" required />
            <button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Reset password'}</button>
          </form>
          {message && <p className="notice" role="status">{message}</p>}
          {mode === 'reset-password' && <button className="text-button" type="button" onClick={() => setMode('sign-in')}>Back to sign in</button>}
        </section>
      </main>
    );
  }

  if (mode === 'request-reset') {
    return (
      <main className="auth-shell">
        <section className="auth-card" aria-labelledby="request-reset-title">
          <p className="eyebrow">Hostel Management System</p>
          <h1 id="request-reset-title">Reset your password</h1>
          <p className="muted">We will send a one-time reset link to the Warden account email address.</p>
          <form onSubmit={(event) => submit(
            event,
            '/api/auth/reset-request',
            { email: event.currentTarget.elements.email.value },
            (result) => setMessage(result.message),
          )}>
            <label htmlFor="reset-email">Warden email</label>
            <input id="reset-email" name="email" type="email" autoComplete="email" required />
            <button type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
          </form>
          {message && <p className="notice" role="status">{message}</p>}
          <button className="text-button" type="button" onClick={() => { setMode('sign-in'); setMessage(''); }}>Back to sign in</button>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="sign-in-title">
        <p className="eyebrow">Hostel Management System</p>
        <h1 id="sign-in-title">Warden sign in</h1>
        <p className="muted">Sign in to continue to the hostel dashboard.</p>
        <form autoComplete="off" onSubmit={(event) => submit(
          event,
          '/api/auth/sign-in',
          {
            email: event.currentTarget.elements.email.value,
            password: event.currentTarget.elements.password.value,
          },
          () => setMode('signed-in'),
        )}>
          <label htmlFor="email">Warden email</label>
          <input id="email" name="email" type="email" autoComplete="off" required />
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="new-password" required />
          <button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        {message && <p className="notice error" role="alert">{message}</p>}
        <button className="text-button" type="button" onClick={() => { setMode('request-reset'); setMessage(''); }}>
          Forgot password?
        </button>
      </section>
    </main>
  );
}
