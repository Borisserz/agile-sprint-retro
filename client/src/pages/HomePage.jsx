import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import AppShell from '../layout/AppShell';
import { useAuth } from '../context/AuthContext';
import { useServerWarmup } from '../hooks/useServerWarmup';
import {
  IconArrowRight,
  IconArrowUp,
  IconCheck,
  IconChevronDown,
  IconDatabase,
  IconKey,
  IconUsers,
} from '../components/Icons';

const FAQ = [
  {
    q: 'What is Sprint Retro?',
    a: 'A web workspace for planning Agile sprints, tracking action items, and running real-time team retrospectives.',
  },
  {
    q: 'Which databases does it use?',
    a: 'PostgreSQL (Sequelize) stores users, sprints, and action items; MongoDB (Mongoose) stores live retrospective cards, votes, chat history, and an alternate sprint document collection.',
  },
  {
    q: 'How do live retros work?',
    a: 'After sign-in, open any sprint room over Socket.IO: presence, three columns, dot voting, and room chat synchronize across connected participants.',
  },
];

const JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Sprint Retro',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  description:
    'Service for planning sprints and retrospectives in Agile teams — React client, Express API, PostgreSQL and MongoDB.',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'BYN',
  },
  author: {
    '@type': 'Person',
    name: 'Сержанович Б. А.',
  },
};

export default function HomePage() {
  const { status } = useAuth();
  const [previewTab, setPreviewTab] = useState('board');
  const [demoVoted, setDemoVoted] = useState(false);

  useServerWarmup();

  useEffect(() => {
    document.title = 'Sprint Retro';
    const el = document.createElement('script');
    el.type = 'application/ld+json';
    el.dataset.sprintRetroLd = '1';
    el.text = JSON.stringify(JSON_LD);
    document.head.appendChild(el);
    return () => el.remove();
  }, []);

  if (status === 'authenticated') {
    return <Navigate to="/sprints" replace />;
  }

  if (status === 'loading') {
    return (
      <AppShell mode="auth">
        <div className="boot" role="status">
          <div className="boot-console">
            <div className="boot-mark" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <div className="boot-copy">
              <p>Restoring session</p>
              <span>GET /profile…</span>
            </div>
            <div className="boot-track" aria-hidden="true">
              <span />
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell mode="marketing">
      <main className="landing" id="home">
        <header className="landing__hero">
          <div className="landing__hero-copy">
            <p className="landing__eyebrow">Agile workspace · PostgreSQL &amp; MongoDB</p>
            <h1 className="landing__title">Sprint Retro</h1>
            <p className="landing__lead">
              Plan iterations, track concrete action items, and run synchronized three-column
              retrospectives with live voting and room chat in one place.
            </p>
            <div className="landing__cta">
              <Link className="btn btn-main" to="/register">
                Create account
                <IconArrowRight size={15} />
              </Link>
              <Link className="btn btn-quiet" to="/login">
                Sign in
              </Link>
            </div>
            <ul className="landing__facts">
              <li>
                <IconCheck size={15} />
                JWT role access
              </li>
              <li>
                <IconCheck size={15} />
                Dual-store sprint board
              </li>
              <li>
                <IconCheck size={15} />
                Socket.IO live rooms
              </li>
            </ul>
          </div>

          <div className="landing__preview" aria-label="Interactive interface preview">
            <div className="landing__preview-bar">
              <div className="landing__preview-dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              <div className="landing__preview-tabs" role="tablist" aria-label="Preview view">
                <button
                  type="button"
                  role="tab"
                  aria-selected={previewTab === 'board'}
                  className={`landing__preview-tab${previewTab === 'board' ? ' is-on' : ''}`}
                  onClick={() => setPreviewTab('board')}
                >
                  Sprint Board
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={previewTab === 'retro'}
                  className={`landing__preview-tab${previewTab === 'retro' ? ' is-on' : ''}`}
                  onClick={() => setPreviewTab('retro')}
                >
                  Live Retro
                </button>
              </div>
            </div>

            {previewTab === 'board' ? (
              <div className="landing__preview-body">
                <div className="preview-card">
                  <div className="preview-card-head">
                    <strong>Sprint 14 · Release Readiness</strong>
                    <span className="pill pill--active">active</span>
                  </div>
                  <p>Stabilize Socket.IO reconnects and finalize cloud CORS rules.</p>
                  <div className="preview-progress">
                    <span>Capacity 34 / 40</span>
                    <div className="preview-progress-bar" aria-hidden="true">
                      <span style={{ width: '85%' }} />
                    </div>
                  </div>
                </div>
                <div className="preview-card preview-card--planned">
                  <div className="preview-card-head">
                    <strong>Sprint 15 · Team Analytics</strong>
                    <span className="pill pill--planned">planned</span>
                  </div>
                  <p>Export retrospective action items and verify sprint health scores.</p>
                  <div className="preview-progress">
                    <span>Capacity 28 / 40</span>
                    <div className="preview-progress-bar" aria-hidden="true">
                      <span style={{ width: '70%' }} />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="landing__preview-body">
                <div className="preview-retro-cols">
                  <div className="preview-retro-col">
                    <h4>Went well</h4>
                    <div className="preview-retro-note">
                      <span>Automated checks caught CORS regression before deploy.</span>
                      <button
                        type="button"
                        className={`preview-vote-btn${demoVoted ? ' is-on' : ''}`}
                        aria-pressed={demoVoted}
                        onClick={() => setDemoVoted((v) => !v)}
                      >
                        <IconArrowUp size={12} />
                        {demoVoted ? 5 : 4}
                      </button>
                    </div>
                  </div>
                  <div className="preview-retro-col preview-retro-col--improve">
                    <h4>Improve</h4>
                    <div className="preview-retro-note">
                      <span>Break large PRs into smaller reviewable slices.</span>
                    </div>
                  </div>
                  <div className="preview-retro-col preview-retro-col--action">
                    <h4>Actions</h4>
                    <div className="preview-retro-note">
                      <span>Add smoke test checklist to sprint template.</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </header>

        <section className="landing__section" id="about" aria-labelledby="about-title">
          <h2 id="about-title" className="landing__h2">
            Built around three core modules
          </h2>
          <p className="landing__copy">
            Each stage of an iteration lives in a dedicated module with clean API contracts,
            role enforcement, and responsive controls across desktop and mobile screens.
          </p>
          <ul className="landing__grid" role="list">
            <li className="landing__card">
              <span className="landing__card-icon" aria-hidden="true">
                <IconKey size={18} />
              </span>
              <h3 className="landing__h3">Auth &amp; Role Control</h3>
              <p>
                Registration, JWT session restore, password updates, and server-side separation
                between <code>member</code> and <code>facilitator</code> roles.
              </p>
            </li>
            <li className="landing__card">
              <span className="landing__card-icon" aria-hidden="true">
                <IconDatabase size={18} />
              </span>
              <h3 className="landing__h3">Dual-Store Sprint Board</h3>
              <p>
                Full sprint CRUD, action items, debounced search, status filters, and instant
                switching between PostgreSQL and MongoDB stores.
              </p>
            </li>
            <li className="landing__card">
              <span className="landing__card-icon" aria-hidden="true">
                <IconUsers size={18} />
              </span>
              <h3 className="landing__h3">Live Retro Rooms</h3>
              <p>
                Real-time three-column cards, dot voting, presence badges, typing indicators,
                and persistent room chat powered by Socket.IO.
              </p>
            </li>
          </ul>
        </section>

        <section className="landing__section" id="faq" aria-labelledby="faq-title">
          <h2 id="faq-title" className="landing__h2">
            Frequently asked questions
          </h2>
          <div className="landing__faq">
            {FAQ.map((item) => (
              <details key={item.q} className="landing__faq-item">
                <summary>
                  <span>{item.q}</span>
                  <span className="landing__faq-chevron" aria-hidden="true">
                    <IconChevronDown size={16} />
                  </span>
                </summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section
          className="landing__section landing__section--cta"
          id="contact"
          aria-labelledby="cta-title"
        >
          <div>
            <h2 id="cta-title" className="landing__h2">
              Ready to facilitate?
            </h2>
            <p className="landing__copy">
              Sign in with the local seed facilitator <code>facilitator@agile.local</code> /{' '}
              <code>Password1!</code> or create a new member account.
            </p>
          </div>
          <Link className="btn btn-main" to="/login">
            Open the board
            <IconArrowRight size={15} />
          </Link>
        </section>
      </main>
    </AppShell>
  );
}
