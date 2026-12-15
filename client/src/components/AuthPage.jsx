import { useState } from 'react';
import { loginAccount, registerAccount } from '../services/authApi.js';

export default function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isRegistering = mode === 'register';

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      const values = isRegistering ? { name, email, password } : { email, password };
      const result = isRegistering ? await registerAccount(values) : await loginAccount(values);
      onAuthenticated(result);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  function changeMode(nextMode) {
    setMode(nextMode);
    setError('');
  }

  return (
    <main className="page-shell page-shell--centered">
      <header className="topbar">
        <a className="brand" href="/" aria-label="FinTrack home">
          <span className="brand-mark" aria-hidden="true">F</span>
          <span>FinTrack</span>
        </a>
        <span className="environment-label">PERSONAL FINANCE</span>
      </header>

      <section className="auth-card" aria-labelledby="auth-title">
        <p className="eyebrow">A CLEARER VIEW OF YOUR MONEY</p>
        <h1 id="auth-title">{isRegistering ? 'Create your account' : 'Welcome back'}</h1>
        <p className="intro">
          {isRegistering ? 'Get started with your personal finance workspace.' : 'Sign in to continue to your personal finance workspace.'}
        </p>

        <div className="auth-switch" role="group" aria-label="Account access">
          <button
            className={`auth-switch__option ${mode === 'login' ? 'is-active' : ''}`}
            type="button"
            aria-pressed={mode === 'login'}
            onClick={() => changeMode('login')}
          >
            Sign in
          </button>
          <button
            className={`auth-switch__option ${mode === 'register' ? 'is-active' : ''}`}
            type="button"
            aria-pressed={mode === 'register'}
            onClick={() => changeMode('register')}
          >
            Create account
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {isRegistering && (
            <label className="form-field">
              <span>Name</span>
              <input
                autoComplete="name"
                maxLength={80}
                name="name"
                onChange={(event) => setName(event.target.value)}
                required
                value={name}
              />
            </label>
          )}
          <label className="form-field">
            <span>Email</span>
            <input
              autoComplete="email"
              maxLength={254}
              name="email"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>
          <label className="form-field">
            <span>Password</span>
            <input
              autoComplete={isRegistering ? 'new-password' : 'current-password'}
              maxLength={72}
              name="password"
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
            {isRegistering && <small>Use at least 8 characters.</small>}
          </label>

          {error && <p className="form-error" role="alert">{error}</p>}

          <button className="button button--primary submit-button" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Please wait…' : isRegistering ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p className="auth-footnote">Your password is protected and never shown in your profile.</p>
      </section>

      <footer className="footer">FinTrack <span aria-hidden="true">·</span> Authentication</footer>
    </main>
  );
}
