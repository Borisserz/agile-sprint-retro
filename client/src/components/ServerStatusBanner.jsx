import { IconCheck, IconRefresh } from './Icons';

export default function ServerStatusBanner({ serverState, onRetry }) {
  if (serverState === 'idle') return null;

  return (
    <div className={`server-status server-status--${serverState}`} role="status">
      <span className="server-status-copy">
        {serverState === 'ready' ? (
          <IconCheck size={14} />
        ) : (
          <span className="server-status-dot" aria-hidden="true" />
        )}
        <span>
          {serverState === 'waking' && 'Waking up server (~20–40s on free hosting)…'}
          {serverState === 'ready' && 'Server is awake and ready'}
          {serverState === 'offline' && 'Server is still waking up or unreachable'}
        </span>
      </span>
      {serverState === 'offline' && (
        <button type="button" className="btn btn-quiet btn--sm" onClick={onRetry}>
          <IconRefresh size={13} />
          Retry
        </button>
      )}
    </div>
  );
}
