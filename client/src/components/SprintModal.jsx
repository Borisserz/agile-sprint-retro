import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { IconArrowRight, IconCheck, IconClose, IconStar } from './Icons';

const HEALTH_LABELS = {
  1: 'Needs attention',
  2: 'Rocky',
  3: 'Steady',
  4: 'Strong',
  5: 'Great',
};

function toDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toISOString().slice(0, 10);
}

export default function SprintModal({ sprint, health = 0, onHealthChange, onClose, onOpenRetro }) {
  const [hoverStar, setHoverStar] = useState(0);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  if (!sprint) return null;

  const items = Array.isArray(sprint.actionItems) ? sprint.actionItems : [];
  const doneCount = items.filter((item) => item.done).length;
  const pct = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;
  const activeRating = hoverStar || health;
  const displayScore = activeRating;

  return createPortal(
    <div className="sprint-modal" role="presentation" onClick={onClose}>
      <div
        className="sprint-modal__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sprint-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sprint-modal__header">
          <div>
            <p className="sprint-modal__kicker">Sprint details</p>
            <h2 id="sprint-modal-title" className="sprint-modal__title">
              {sprint.name}
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn--icon"
            onClick={onClose}
            aria-label="Close modal"
          >
            <IconClose size={17} />
          </button>
        </header>

        <article
          className="sprint-modal__body"
          itemScope
          itemType="https://schema.org/CreativeWork"
        >
          <meta itemProp="name" content={sprint.name} />
          <p className="sprint-modal__goal" itemProp="description">
            {sprint.goal}
          </p>
          <dl className="sprint-modal__meta">
            <div>
              <dt>Status</dt>
              <dd>
                <span className={`pill pill--${sprint.status}`}>{sprint.status}</span>
              </dd>
            </div>
            <div>
              <dt>Dates</dt>
              <dd>
                {toDate(sprint.startDate)} → {toDate(sprint.endDate)}
              </dd>
            </div>
            <div>
              <dt>Capacity</dt>
              <dd>{sprint.capacity ?? '—'}</dd>
            </div>
          </dl>

          <section className="sprint-modal__health" aria-label="Sprint health rating">
            <p className="sprint-modal__health-label">Team health (local)</p>
            <div
              className="sprint-modal__stars"
              role="group"
              aria-label="Rate sprint health"
              onMouseLeave={() => setHoverStar(0)}
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`sprint-modal__star${activeRating >= n ? ' is-on' : ''}`}
                  aria-pressed={health >= n}
                  aria-label={`${n} of 5`}
                  onMouseEnter={() => setHoverStar(n)}
                  onClick={() => onHealthChange(health === n ? 0 : n)}
                >
                  <IconStar size={18} filled={activeRating >= n} />
                </button>
              ))}
              <span className="sprint-modal__health-val">
                {displayScore ? `${displayScore}/5 · ${HEALTH_LABELS[displayScore]}` : 'Not rated'}
              </span>
            </div>
          </section>

          <section className="sprint-modal__actions" aria-labelledby="modal-actions-title">
            <div className="action-items-head">
              <h3 id="modal-actions-title">Action items ({items.length})</h3>
              {items.length > 0 && (
                <div className="action-items-meta">
                  <div className="action-items-progress" aria-hidden="true">
                    <span className="action-items-bar" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="action-items-count">
                    {doneCount}/{items.length}
                  </span>
                </div>
              )}
            </div>
            {items.length === 0 ? (
              <p className="sprint-modal__empty">No action items yet.</p>
            ) : (
              <ul className="sprint-modal__list">
                {items.map((item) => (
                  <li key={item.id} className={item.done ? 'is-done' : undefined}>
                    {item.done && <IconCheck size={14} />}
                    <span>{item.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </article>

        <footer className="sprint-modal__footer">
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Close
          </button>
          <button type="button" className="btn btn-main" onClick={onOpenRetro}>
            Open retro
            <IconArrowRight size={15} />
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
