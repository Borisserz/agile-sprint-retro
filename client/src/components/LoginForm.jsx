import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import { useServerWarmup } from '../hooks/useServerWarmup';
import ServerStatusBanner from './ServerStatusBanner';
import { IconArrowRight, IconEye, IconEyeOff } from './Icons';

const DEMO_ACCOUNTS = [
  { role: 'Facilitator', email: 'facilitator@agile.local' },
  { role: 'Member', email: 'member@agile.local' },
];

export default function LoginForm({ onSignedIn, notice, bootError }) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('facilitator@agile.local');
  const [password, setPassword] = useState('Password1!');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const { serverState, retryWarmup } = useServerWarmup();

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
      onSignedIn?.();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail) {
    setEmail(demoEmail);
    setPassword('Password1!');
    setError(null);
  }

  return (
    <main className="login-room">
      <div className="auth-stack">
        {notice && (
          <p className="banner banner--ok" role="status">
            {notice}
          </p>
        )}
        {bootError && (
          <p className="banner banner--error" role="alert">
            {bootError}
          </p>
        )}

        <section className="login-panel" aria-labelledby="login-title">
          <div className="rail-head">
            <p className="rail-tag">Auth</p>
            <h1 id="login-title">Sign in to Sprint Retro</h1>
            <p>Access the sprint board and live retrospective rooms</p>
          </div>

          <div className="demo-switch" role="group" aria-label="Local demo accounts">
            <span className="demo-switch-label">Local seed</span>
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                className={`seg-btn${email === acc.email ? ' is-on' : ''}`}
                onClick={() => fillDemo(acc.email)}
              >
                {acc.role}
              </button>
            ))}
          </div>

          <ServerStatusBanner serverState={serverState} onRetry={retryWarmup} />

          <form className="compose" onSubmit={onSubmit}>
            <label>
              Email
              <input
                type="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="username"
              />
            </label>
            <label>
              Password
              <div className="input-wrap">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="input-addon-btn"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <IconEyeOff size={16} /> : <IconEye size={16} />}
                </button>
              </div>
            </label>
            {error && (
              <p className="banner banner--error" role="alert">
                {error}
              </p>
            )}
            <div className="compose-actions">
              <button type="submit" className="btn btn-main" disabled={loading}>
                {loading ? (serverState === 'waking' ? 'Waking server…' : 'Signing in…') : 'Sign in'}
                <IconArrowRight size={15} />
              </button>
            </div>
            <p className="login-hint">
              Password for local seeds: <code>Password1!</code> ·{' '}
              <Link to="/register">Create account</Link>
            </p>
          </form>
        </section>
      </div>
    </main>
  );
}
