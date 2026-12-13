import { useEffect, useMemo, useRef, useState } from 'react';
import { getSocket } from '../socket';
import {
  IconArrowDown,
  IconArrowLeft,
  IconArrowUp,
  IconPlus,
  IconSend,
  IconTrash,
  IconUsers,
} from './Icons';

const COLUMNS = [
  { id: 'went-well', title: 'Went well' },
  { id: 'improve', title: 'Improve' },
  { id: 'action', title: 'Actions' },
];

function formatTime(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function isSameAuthorCluster(prev, curr) {
  if (!prev || !curr) return false;
  if (prev.userId !== curr.userId) return false;
  const t1 = new Date(prev.createdAt).getTime();
  const t2 = new Date(curr.createdAt).getTime();
  if (Number.isNaN(t1) || Number.isNaN(t2)) return false;
  return Math.abs(t2 - t1) <= 120000;
}

export default function RetroBoard({ sprint, user, onClose }) {
  const [status, setStatus] = useState('connecting');
  const [error, setError] = useState(null);
  const [users, setUsers] = useState([]);
  const [cards, setCards] = useState([]);
  const [cardSort, setCardSort] = useState('newest');
  const [messages, setMessages] = useState([]);
  const [notices, setNotices] = useState([]);
  const [draft, setDraft] = useState('');
  const [typingLabel, setTypingLabel] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [popVoteId, setPopVoteId] = useState(null);

  const feedRef = useRef(null);
  const atBottomRef = useRef(true);
  const initialScrollDone = useRef(false);
  const typingTimer = useRef(null);
  const remoteTypingTimer = useRef(null);
  const confirmTimerRef = useRef(null);
  const votePopTimerRef = useRef(null);

  const [cardDrafts, setCardDrafts] = useState({
    'went-well': '',
    improve: '',
    action: '',
  });

  const myId = user?.id;

  const cardsByColumn = useMemo(() => {
    const map = { 'went-well': [], improve: [], action: [] };
    for (const card of cards) {
      if (map[card.column]) map[card.column].push(card);
    }
    if (cardSort === 'votes') {
      for (const key of Object.keys(map)) {
        map[key].sort((a, b) => (Number(b.votes) || 0) - (Number(a.votes) || 0));
      }
    }
    return map;
  }, [cards, cardSort]);

  const totalVotes = useMemo(
    () => cards.reduce((sum, card) => sum + (Number(card.votes) || 0), 0),
    [cards],
  );

  useEffect(() => {
    document.title = `Retro: ${sprint.name} | Sprint Retro`;
  }, [sprint.name]);

  useEffect(() => {
    return () => {
      clearTimeout(confirmTimerRef.current);
      clearTimeout(votePopTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    let socket;
    let joined = false;
    initialScrollDone.current = false;
    atBottomRef.current = true;

    try {
      socket = getSocket();
    } catch (err) {
      setError(err.message);
      setStatus('error');
      return undefined;
    }

    function pushNotice(text) {
      setNotices((prev) => [...prev.slice(-8), { id: `${Date.now()}-${Math.random()}`, text }]);
    }

    function doJoin() {
      if (!active || joined) return;
      joined = true;
      setStatus('joining');
      socket.emit('retro:join', { sprintId: sprint.id }, (res) => {
        if (!active) return;
        if (!res || res.error) {
          joined = false;
          setError(res?.error || 'Could not join room');
          setStatus('error');
          return;
        }
        setUsers(res.users || []);
        setCards(res.cards || []);
        setMessages(res.history || []);
        setStatus('live');
        setError(null);
      });
    }

    function onConnect() {
      joined = false;
      doJoin();
    }

    function onConnectError(err) {
      if (!active) return;
      setError(err.message || 'Socket connection failed');
      setStatus('error');
    }

    function onPresence(payload) {
      setUsers(payload.users || []);
    }

    function onJoined(payload) {
      setUsers(payload.users || []);
      if (payload.user?.email) {
        pushNotice(`${payload.user.email} joined the retro`);
      }
    }

    function onLeft(payload) {
      setUsers(payload.users || []);
      if (payload.user?.email) {
        pushNotice(`${payload.user.email} left`);
      }
    }

    function onMessage(message) {
      setMessages((prev) => [...prev, message]);
      if (!atBottomRef.current && message.userId !== user?.id) {
        setUnreadCount((c) => c + 1);
      }
    }

    function onVotes(payload) {
      setCards(payload.cards || []);
    }

    function onCards(payload) {
      setCards(payload.cards || []);
    }

    function onTyping(payload) {
      if (!payload?.email || payload.email === user?.email) return;
      if (payload.isTyping) {
        setTypingLabel(`${payload.email} is typing`);
        clearTimeout(remoteTypingTimer.current);
        remoteTypingTimer.current = setTimeout(() => setTypingLabel(''), 1600);
      } else {
        setTypingLabel('');
      }
    }

    socket.on('connect', onConnect);
    socket.on('connect_error', onConnectError);
    socket.on('retro:presence', onPresence);
    socket.on('user:joined', onJoined);
    socket.on('user:left', onLeft);
    socket.on('retro:message', onMessage);
    socket.on('retro:votes', onVotes);
    socket.on('retro:cards', onCards);
    socket.on('retro:typing', onTyping);

    if (socket.connected) onConnect();
    else socket.connect();

    return () => {
      active = false;
      clearTimeout(typingTimer.current);
      clearTimeout(remoteTypingTimer.current);
      socket.off('connect', onConnect);
      socket.off('connect_error', onConnectError);
      socket.off('retro:presence', onPresence);
      socket.off('user:joined', onJoined);
      socket.off('user:left', onLeft);
      socket.off('retro:message', onMessage);
      socket.off('retro:votes', onVotes);
      socket.off('retro:cards', onCards);
      socket.off('retro:typing', onTyping);
      socket.emit('retro:leave');
    };
  }, [sprint.id, user?.email, user?.id]);

  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    if (!initialScrollDone.current || atBottomRef.current) {
      el.scrollTop = el.scrollHeight;
      initialScrollDone.current = true;
    }
  }, [messages, notices]);

  function onFeedScroll() {
    const el = feedRef.current;
    if (!el) return;
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    atBottomRef.current = isNearBottom;
    if (isNearBottom) setUnreadCount(0);
  }

  function jumpToLatest() {
    const el = feedRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    atBottomRef.current = true;
    setUnreadCount(0);
  }

  function sendTyping(isTyping) {
    try {
      const socket = getSocket();
      socket.emit('retro:typing', { isTyping });
    } catch {
      /* ignore */
    }
  }

  function onDraftChange(e) {
    setDraft(e.target.value);
    sendTyping(true);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => sendTyping(false), 900);
  }

  function onSend(e) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    atBottomRef.current = true;
    setUnreadCount(0);
    const socket = getSocket();
    socket.emit('retro:message', { text }, (res) => {
      if (res?.error) setError(res.error);
    });
    setDraft('');
    sendTyping(false);
  }

  function onVote(cardId) {
    clearTimeout(votePopTimerRef.current);
    setPopVoteId(cardId);
    votePopTimerRef.current = window.setTimeout(() => setPopVoteId(null), 320);

    const socket = getSocket();
    socket.emit('retro:vote', { cardId }, (res) => {
      if (res?.error) setError(res.error);
      else if (res?.cards) setCards(res.cards);
    });
  }

  function onAddCard(column, e) {
    e.preventDefault();
    const text = (cardDrafts[column] || '').trim();
    if (!text) return;
    const socket = getSocket();
    socket.emit('retro:card:create', { column, text }, (res) => {
      if (res?.error) setError(res.error);
      else if (res?.cards) {
        setCards(res.cards);
        setCardDrafts((prev) => ({ ...prev, [column]: '' }));
      }
    });
  }

  function requestDeleteCard(cardId) {
    clearTimeout(confirmTimerRef.current);
    setConfirmDeleteId(cardId);
    confirmTimerRef.current = window.setTimeout(() => setConfirmDeleteId(null), 4000);
  }

  function confirmDeleteCard(cardId) {
    clearTimeout(confirmTimerRef.current);
    setConfirmDeleteId(null);
    const socket = getSocket();
    socket.emit('retro:card:delete', { cardId }, (res) => {
      if (res?.error) setError(res.error);
      else if (res?.cards) setCards(res.cards);
    });
  }

  return (
    <main className="retro-page" id="main-content" aria-labelledby="retro-title">
      <div className="retro-panel">
        <header className="retro-head">
          <div>
            <p className="retro-kicker">Live retrospective · room retro:{sprint.id}</p>
            <h1 id="retro-title">{sprint.name}</h1>
            <p className="retro-sub">{sprint.goal}</p>
          </div>
          <div className="retro-head-actions">
            <span className="retro-stats">
              {cards.length} cards · {totalVotes} votes
            </span>
            <span className={`retro-live retro-live--${status}`}>
              {status === 'live' ? 'Live' : status}
            </span>
            <button type="button" className="btn btn-quiet btn--sm" onClick={onClose}>
              <IconArrowLeft size={14} />
              Close
            </button>
          </div>
        </header>

        {error && (
          <p className="banner banner--error retro-banner" role="alert">
            {error}
          </p>
        )}

        <div className="retro-grid">
          <section className="retro-board" aria-label="Dot voting board">
            <div className="retro-toolbar">
              <div className="retro-presence">
                <div className="retro-section-head">
                  <p className="retro-section-label">
                    <IconUsers size={14} />
                    In room ({users.length})
                  </p>
                </div>
                <ul>
                  {users.map((u) => (
                    <li key={u.socketId}>
                      <span className="retro-presence-avatar" aria-hidden="true">
                        {(u.email || 'U').slice(0, 1).toUpperCase()}
                      </span>
                      <span>{u.email}</span>
                      <em>{u.role}</em>
                    </li>
                  ))}
                  {users.length === 0 && <li className="retro-muted">Waiting for people…</li>}
                </ul>
              </div>

              <div className="seg" role="group" aria-label="Sort retro cards">
                <button
                  type="button"
                  className={`seg-btn${cardSort === 'newest' ? ' is-on' : ''}`}
                  aria-pressed={cardSort === 'newest'}
                  onClick={() => setCardSort('newest')}
                >
                  Newest
                </button>
                <button
                  type="button"
                  className={`seg-btn${cardSort === 'votes' ? ' is-on' : ''}`}
                  aria-pressed={cardSort === 'votes'}
                  onClick={() => setCardSort('votes')}
                >
                  Top voted
                </button>
              </div>
            </div>

            <div className="retro-columns">
              {COLUMNS.map((col) => {
                const colCards = cardsByColumn[col.id] || [];
                const colDraft = cardDrafts[col.id] || '';
                return (
                  <div key={col.id} className={`retro-col retro-col--${col.id}`}>
                    <div className="retro-col-head">
                      <h3>{col.title}</h3>
                      <span className="retro-col-count">{colCards.length}</span>
                    </div>
                    <ul>
                      {colCards.length === 0 && (
                        <li className="retro-col-empty">No cards yet</li>
                      )}
                      {colCards.map((card) => {
                        const mine = card.voterIds?.includes(myId);
                        const canDelete =
                          card.authorId === myId || user?.role === 'facilitator';
                        const isConfirming = confirmDeleteId === card.id;
                        return (
                          <li key={card.id} className={`retro-card${mine ? ' is-voted' : ''}`}>
                            <p>{card.text}</p>
                            {card.authorEmail && (
                              <span className="retro-card-author">
                                {card.authorId === myId ? 'you' : card.authorEmail}
                              </span>
                            )}
                            <div className="retro-card-actions">
                              <button
                                type="button"
                                className={`retro-vote${popVoteId === card.id ? ' is-pop' : ''}`}
                                onClick={() => onVote(card.id)}
                                aria-pressed={Boolean(mine)}
                                disabled={status !== 'live'}
                              >
                                <IconArrowUp size={13} />
                                {card.votes || 0}
                              </button>
                              {canDelete && (
                                isConfirming ? (
                                  <span className="confirm-group" role="group" aria-label="Confirm delete card">
                                    <button
                                      type="button"
                                      className="btn btn-kill-solid btn--sm"
                                      onClick={() => confirmDeleteCard(card.id)}
                                      disabled={status !== 'live'}
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-ghost btn--sm"
                                      onClick={() => setConfirmDeleteId(null)}
                                    >
                                      Cancel
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn--sm"
                                    onClick={() => requestDeleteCard(card.id)}
                                    disabled={status !== 'live'}
                                  >
                                    <IconTrash size={13} />
                                    Delete
                                  </button>
                                )
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                    <form className="retro-compose" onSubmit={(e) => onAddCard(col.id, e)}>
                      <input
                        value={colDraft}
                        onChange={(e) =>
                          setCardDrafts((prev) => ({ ...prev, [col.id]: e.target.value }))
                        }
                        placeholder="Add card…"
                        maxLength={500}
                        disabled={status !== 'live'}
                        aria-label={`Add card to ${col.title}`}
                      />
                      <button
                        type="submit"
                        className="btn btn-quiet btn--sm"
                        disabled={status !== 'live' || !colDraft.trim()}
                      >
                        <IconPlus size={14} />
                        Add
                      </button>
                    </form>
                    {colDraft.length > 380 && (
                      <span className="retro-char-count">{colDraft.length}/500</span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="retro-chat" aria-label="Retro chat">
            <div className="retro-section-head">
              <p className="retro-section-label">Room chat ({messages.length})</p>
            </div>
            <div className="retro-feed-wrap">
              <div className="retro-feed" ref={feedRef} onScroll={onFeedScroll}>
                {notices.map((n) => (
                  <p key={n.id} className="retro-notice">
                    {n.text}
                  </p>
                ))}
                {messages.map((m, idx) => {
                  const isMine = m.userId === myId;
                  const grouped = isSameAuthorCluster(messages[idx - 1], m);
                  const avatarChar = (m.email || 'U').slice(0, 1).toUpperCase();
                  return (
                    <div
                      key={m.id}
                      className={`retro-msg-row${isMine ? ' is-mine' : ''}${grouped ? ' is-grouped' : ''}`}
                    >
                      {!isMine && (
                        grouped ? (
                          <span className="retro-msg-spacer" aria-hidden="true" />
                        ) : (
                          <span className="retro-msg-avatar" aria-hidden="true">
                            {avatarChar}
                          </span>
                        )
                      )}
                      <article
                        className={`retro-msg${isMine ? ' is-mine' : ''}${grouped ? ' retro-msg--grouped' : ''}`}
                      >
                        {!grouped && (
                          <header>
                            <strong>{isMine ? 'You' : m.email}</strong>
                            <time>{formatTime(m.createdAt)}</time>
                          </header>
                        )}
                        <p>{m.text}</p>
                      </article>
                    </div>
                  );
                })}
                {messages.length === 0 && notices.length === 0 && (
                  <p className="retro-muted">Say what worked and what to change.</p>
                )}
              </div>
              {unreadCount > 0 && (
                <button type="button" className="retro-jump-btn" onClick={jumpToLatest}>
                  <IconArrowDown size={13} />
                  {unreadCount} new {unreadCount === 1 ? 'message' : 'messages'}
                </button>
              )}
            </div>
            <p className="retro-typing" aria-live="polite">
              {typingLabel ? (
                <span className="retro-typing-inner">
                  <span className="typing-dots" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  {typingLabel}
                </span>
              ) : (
                '\u00a0'
              )}
            </p>
            <form className="retro-compose" onSubmit={onSend}>
              <input
                value={draft}
                onChange={onDraftChange}
                placeholder="Message the room…"
                maxLength={1000}
                disabled={status !== 'live'}
                aria-label="Message the room"
              />
              <button
                type="submit"
                className="btn btn-main btn--sm"
                disabled={status !== 'live' || !draft.trim()}
              >
                <IconSend size={14} />
                Send
              </button>
            </form>
            {draft.length > 800 && (
              <span className="retro-char-count">{draft.length}/1000</span>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
