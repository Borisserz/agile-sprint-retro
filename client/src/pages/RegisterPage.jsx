import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { getErrorMessage, register } from '../api';
import AppShell from '../layout/AppShell';
import { useAuth } from '../context/AuthContext';
import { useServerWarmup } from '../hooks/useServerWarmup';
import ServerStatusBanner from '../components/ServerStatusBanner';
import { IconArrowRight, IconEye, IconEyeOff } from '../components/Icons';

export default function RegisterPage() {
  const { status } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const { serverState, retryWarmup } = useServerWarmup();

  if (status === 'authenticated') {
    return <Navigate to="/sprints" replace />;
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    setLoading(true);
    try {
      await register(email.trim(), password);
      navigate('/login', {
        replace: true,
        state: { notice: 'Account created. Sign in with your credentials.' },
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell mode="auth">
      <main className="login-room">
        <section className="login-panel" aria-labelledby="register-title">
          <div className="rail-head">
            <p className="rail-tag">Auth</p>
            <h1 id="register-title">Create account</h1>
            <p>Register as a team member (min 8 characters)</p>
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
                placeholder="member@team.local"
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
                  minLength={8}
                  autoComplete="new-password"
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
            <label>
              Confirm password
              <input
                type={showPassword ? 'text' : 'password'}
                name="confirm"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
              />
            </label>
            {error && (
              <p className="banner banner--error" role="alert">
                {error}
              </p>
            )}
            <div className="compose-actions">
              <button type="submit" className="btn btn-main" disabled={loading}>
                {loading ? (serverState === 'waking' ? 'Waking server…' : 'Creating…') : 'Register'}
                <IconArrowRight size={15} />
              </button>
            </div>
            <p className="login-hint">
              Already registered? <Link to="/login">Sign in</Link>
            </p>
          </form>
        </section>
      </main>
    </AppShell>
  );
}
