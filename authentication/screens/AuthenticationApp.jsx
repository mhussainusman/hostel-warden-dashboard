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

// NFR-05, FR-01–16: Authentication gates the Warden workspace and its page links.
export default function AuthenticationApp({ pages = [] }) {
  const resetToken = new URLSearchParams(window.location.search).get('token');
  const [mode, setMode] = useState(resetToken ? 'reset-password' : 'loading');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const activePage = pages.find((page) => page.href === window.location.pathname) || pages[0];

  useEffect(() => {
    if (resetToken) {
      return;
    }
    requestJson('/api/auth/sign-in')
      .then(({ authenticated }) => {
        if (authenticated && pages.length > 0 && !pages.some((page) => page.href === window.location.pathname)) {
          window.history.replaceState({}, '', pages[0].href);
        }
        setMode(authenticated ? 'signed-in' : 'sign-in');
      })
      .catch((error) => {
        setMessage(error.message);
        setMode('sign-in');
      });
  }, [resetToken, pages]);

  function enterWorkspace() {
    if (pages.length > 0 && !pages.some((page) => page.href === window.location.pathname)) {
      window.history.replaceState({}, '', pages[0].href);
    }
    setMode('signed-in');
  }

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
      <div
        className={`workspace-shell${sidebarOpen ? '' : ' workspace-shell--sidebar-closed'}`}
        data-page={activePage?.href.slice(1) || 'workspace'}
      >
        <button
          className="workspace-brand-mark workspace-sidebar-toggle"
          type="button"
          aria-label={sidebarOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={sidebarOpen}
          aria-controls="workspace-sidebar"
          title={sidebarOpen ? 'Close navigation' : 'Open navigation'}
          onClick={() => setSidebarOpen(!sidebarOpen)}
        >
          <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <path d="M4.5 26.5h23M7.5 26V13.5L16 7l8.5 6.5V26" />
            <path d="M11 26v-8h10v8M12 13h.01M20 13h.01M15 21h2" />
            <path d="m25.5 5 .5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5-1.5-.5 1.5-.5.5-1.5Z" />
          </svg>
        </button>
        <aside
          id="workspace-sidebar"
          className="workspace-sidebar"
          aria-hidden={!sidebarOpen}
          inert={!sidebarOpen}
        >
          <a className="workspace-brand" href="/dashboard" aria-label="Hostel Warden home">
            <span className="workspace-brand-copy">
              <strong>Haven</strong>
              <small>HOSTEL MANAGEMENT</small>
            </span>
          </a>

          <div className="workspace-identity">
            <span className="workspace-avatar" aria-hidden="true">
              <svg viewBox="0 0 32 32" fill="none">
                <path d="m8 11 8-3.5L24 11v2H8v-2Z" />
                <path d="M11 14v2a5 5 0 0 0 10 0v-2" />
                <path d="M5.5 28a10.5 10.5 0 0 1 21 0" />
                <path d="M15 12h2" />
              </svg>
            </span>
            <span>
              <strong>Warden</strong>
              <small>Administrator</small>
            </span>
            <span className="workspace-online-dot" aria-label="Signed in" />
          </div>

          <p className="workspace-nav-label">WORKSPACE</p>
          <nav className="workspace-navigation" aria-label="Main navigation">
            {pages.map((page, index) => {
              const isActive = page.href === activePage?.href;
              return (
                <a
                  className={`workspace-nav-link${isActive ? ' workspace-nav-link--active' : ''}`}
                  href={page.href}
                  aria-current={isActive ? 'page' : undefined}
                  key={page.href}
                >
                  <span className="workspace-nav-index" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span>{page.label}</span>
                  {isActive && <span className="workspace-nav-indicator" aria-hidden="true" />}
                </a>
              );
            })}
          </nav>

          <div className="workspace-sidebar-footer">
            <span className="workspace-shield" aria-hidden="true">✓</span>
            <span>
              <strong>Private workspace</strong>
              <small>Protected by Authentication</small>
            </span>
          </div>
        </aside>

        <main className="workspace-main">
          <header className="workspace-topbar">
            <div>
              <p className="workspace-topbar-label">WARDEN WORKSPACE</p>
              <p className="workspace-topbar-caption">One hostel · One clear view</p>
            </div>
            <div className="workspace-topbar-actions">
              <span className="workspace-session-status">
                <span className="workspace-online-dot" aria-hidden="true" />
                Signed in
              </span>
              <button
                className="sign-out-button"
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setMessage('');
                  try {
                    await requestJson('/api/auth/sign-out', { method: 'POST' });
                    window.history.replaceState({}, '', '/');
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
            </div>
          </header>

          <div className="workspace-page-heading">
            <div>
              <p className="workspace-page-kicker">HOSTEL OPERATIONS</p>
              <h1>{activePage?.label || 'Hostel workspace'}</h1>
              <p>{activePage?.description || 'Manage your hostel from one secure workspace.'}</p>
            </div>
            <div className="workspace-date">
              <span className="workspace-date-label">TODAY</span>
              <strong>{new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium' }).format(new Date())}</strong>
            </div>
          </div>

          {message && <p className="notice error workspace-notice" role="alert">{message}</p>}
          <div className="workspace-content">
            {activePage?.content || <p className="muted">No workspace pages are configured.</p>}
          </div>
          <footer className="workspace-footer">
            <span>Hostel Warden Dashboard</span>
            <span>Secure · Private · Local</span>
          </footer>
        </main>
      </div>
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
          enterWorkspace,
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
