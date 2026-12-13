import { Link } from 'react-router-dom';
import AppShell from '../layout/AppShell';
import { IconArrowLeft } from '../components/Icons';

export default function NotFoundPage() {
  return (
    <AppShell mode="auth">
      <main className="login-room">
        <section className="login-panel" aria-labelledby="not-found-title">
          <div className="rail-head">
            <p className="not-found-code">404</p>
            <h1 id="not-found-title">Page not found</h1>
            <p>This route is not part of Sprint Retro.</p>
          </div>
          <div className="compose-actions" style={{ marginTop: '1.25rem' }}>
            <Link className="btn btn-main" to="/sprints">
              <IconArrowLeft size={15} />
              Back to sprints
            </Link>
          </div>
        </section>
      </main>
    </AppShell>
  );
}
