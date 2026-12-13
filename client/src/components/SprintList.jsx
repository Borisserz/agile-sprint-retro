import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  addSprint,
  deleteSprint,
  fetchSprints,
  getErrorMessage,
  searchSprints,
  updateSprint,
} from '../api';
import { useAuth } from '../context/AuthContext';
import { useLocalStorage } from '../hooks/useLocalStorage';
import ActionItems from './ActionItems';
import RetroTip from './RetroTip';
import SprintModal from './SprintModal';
import {
  IconArrowRight,
  IconCheck,
  IconClose,
  IconEdit,
  IconHeart,
  IconInfo,
  IconPlus,
  IconSearch,
  IconStar,
  IconTrash,
} from './Icons';

function sprintKey(store, id) {
  return `${store}:${id}`;
}

const STATUSES = ['planned', 'active', 'done'];
const FILTERS = ['all', ...STATUSES];
const STORES = [
  { id: 'pg', label: 'PostgreSQL' },
  { id: 'mongo', label: 'MongoDB' },
];
const SORT_LABELS = {
  default: 'default',
  date: 'start date',
  capacity: 'capacity',
  favorites: 'favorites',
};
const QUICK_DURATIONS = [7, 14, 21];
const SEARCH_DEBOUNCE_MS = 400;

function sameId(a, b) {
  return String(a) === String(b);
}

function todayInput() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function plusDaysInput(days) {
  return addDaysToIso(todayInput(), days);
}

function addDaysToIso(isoDate, days) {
  const parts = String(isoDate || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  const [y, m, d] = parts;
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function toInputDate(value) {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return String(value);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function diffDays(startStr, endStr) {
  const a = toInputDate(startStr);
  const b = toInputDate(endStr);
  if (!a || !b) return null;
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

const emptyForm = {
  name: '',
  goal: '',
  status: 'planned',
  capacity: '',
  startDate: todayInput(),
  endDate: plusDaysInput(14),
};

function toPayload(form) {
  return {
    name: form.name.trim(),
    goal: form.goal.trim(),
    status: form.status,
    capacity: form.capacity === '' ? null : Number(form.capacity),
    startDate: form.startDate,
    endDate: form.endDate,
  };
}

export default function SprintList() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [sprints, setSprints] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [filter, setFilter] = useState('all');
  const [store, setStore] = useState('pg');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('default');
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [detailSprint, setDetailSprint] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [popFavId, setPopFavId] = useState(null);
  const [favorites, setFavorites] = useLocalStorage('sprint-retro_favorites', []);
  const [healthMap, setHealthMap] = useLocalStorage('sprint-retro_health', {});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const requestId = useRef(0);
  const searchWrapRef = useRef(null);
  const searchInputRef = useRef(null);
  const railRef = useRef(null);
  const nameInputRef = useRef(null);
  const noticeTimerRef = useRef(null);
  const confirmTimerRef = useRef(null);
  const favPopTimerRef = useRef(null);

  const isFacilitator = user?.role === 'facilitator';

  const loadList = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const { data } = await fetchSprints(store);
      if (id !== requestId.current) return;
      setSprints(Array.isArray(data) ? data : []);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(getErrorMessage(err));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [store]);

  useEffect(() => {
    const q = search.trim();
    const needsQuery = q !== '' || filter !== 'all';
    const delay = needsQuery ? SEARCH_DEBOUNCE_MS : 0;
    const timer = setTimeout(async () => {
      const id = ++requestId.current;
      setLoading(true);
      setError(null);
      try {
        const { data } = needsQuery
          ? await searchSprints({
              store,
              ...(q ? { search: q } : {}),
              ...(filter !== 'all' ? { status: filter } : {}),
            })
          : await fetchSprints(store);
        if (id !== requestId.current) return;
        setSprints(Array.isArray(data) ? data : []);
      } catch (err) {
        if (id !== requestId.current) return;
        setError(getErrorMessage(err));
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [search, filter, store]);

  function onStoreChange(next) {
    if (next === store) return;
    setStore(next);
    setEditingId(null);
    setConfirmDeleteId(null);
    setFormError(null);
    setForm({
      ...emptyForm,
      startDate: todayInput(),
      endDate: plusDaysInput(14),
    });
    setSprints([]);
    setError(null);
  }

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);

  const favCountInStore = useMemo(
    () => sprints.filter((s) => favoriteSet.has(sprintKey(store, s.id))).length,
    [sprints, favoriteSet, store],
  );

  const visibleSprints = useMemo(() => {
    const base = favoritesOnly
      ? sprints.filter((s) => favoriteSet.has(sprintKey(store, s.id)))
      : [...sprints];

    if (sortBy === 'date') {
      base.sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
    } else if (sortBy === 'capacity') {
      base.sort((a, b) => (Number(b.capacity) || 0) - (Number(a.capacity) || 0));
    } else if (sortBy === 'favorites') {
      base.sort((a, b) => {
        const fa = favoriteSet.has(sprintKey(store, a.id)) ? 1 : 0;
        const fb = favoriteSet.has(sprintKey(store, b.id)) ? 1 : 0;
        return fb - fa;
      });
    }
    return base;
  }, [sprints, favoritesOnly, favoriteSet, store, sortBy]);

  const suggestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length < 1) return [];
    return sprints
      .filter((s) => {
        const hay = `${s.name || ''} ${s.goal || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 6);
  }, [search, sprints]);

  useEffect(() => {
    document.title = `Sprints (${visibleSprints.length}) | Sprint Retro`;
  }, [visibleSprints.length]);

  useEffect(() => {
    function onDocClick(e) {
      if (!searchWrapRef.current?.contains(e.target)) setSuggestOpen(false);
    }
    function onGlobalKeyDown(e) {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onGlobalKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onGlobalKeyDown);
    };
  }, []);

  useEffect(() => {
    return () => {
      clearTimeout(noticeTimerRef.current);
      clearTimeout(confirmTimerRef.current);
      clearTimeout(favPopTimerRef.current);
    };
  }, []);

  const stats = useMemo(() => {
    return {
      total: visibleSprints.length,
      planned: visibleSprints.filter((s) => s.status === 'planned').length,
      active: visibleSprints.filter((s) => s.status === 'active').length,
      done: visibleSprints.filter((s) => s.status === 'done').length,
    };
  }, [visibleSprints]);

  const formDuration = useMemo(
    () => diffDays(form.startDate, form.endDate),
    [form.startDate, form.endDate],
  );

  const hasActiveFilters =
    filter !== 'all' || search.trim() !== '' || favoritesOnly || sortBy !== 'default';

  function resetAllFilters() {
    setFilter('all');
    setSearch('');
    setFavoritesOnly(false);
    setSortBy('default');
    setSuggestOpen(false);
  }

  function showNotice(text, tone = 'error') {
    clearTimeout(noticeTimerRef.current);
    setNotice({ text, tone });
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3800);
  }

  function toggleFavorite(id) {
    const key = sprintKey(store, id);
    setFavorites((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
    clearTimeout(favPopTimerRef.current);
    setPopFavId(id);
    favPopTimerRef.current = window.setTimeout(() => setPopFavId(null), 360);
  }

  function setHealth(id, value) {
    const key = sprintKey(store, id);
    setHealthMap((prev) => ({ ...prev, [key]: value }));
  }

  function onChange(e) {
    const { name, value } = e.target;
    setFormError(null);
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function applyQuickDuration(days) {
    setFormError(null);
    setForm((prev) => ({
      ...prev,
      endDate: addDaysToIso(prev.startDate, days),
    }));
  }

  function resetForm() {
    setForm({
      ...emptyForm,
      startDate: todayInput(),
      endDate: plusDaysInput(14),
    });
    setFormError(null);
    setEditingId(null);
  }

  async function onSubmit(e) {
    e.preventDefault();
    const payload = toPayload(form);
    if (!payload.name || !payload.goal) {
      setFormError('Name and goal are required.');
      return;
    }
    const days = diffDays(payload.startDate, payload.endDate);
    if (days === null || days < 0) {
      setFormError('End date must be on or after start date.');
      return;
    }
    if (
      payload.capacity !== null &&
      (!Number.isInteger(payload.capacity) || payload.capacity < 0)
    ) {
      setFormError('Capacity must be a non-negative integer.');
      return;
    }
    setFormError(null);

    if (editingId !== null) {
      const snapshot = sprints.find((s) => sameId(s.id, editingId));
      setSprints((prev) =>
        prev.map((s) => (sameId(s.id, editingId) ? { ...s, ...payload } : s)),
      );
      try {
        const { data } = await updateSprint(editingId, payload, store);
        setSprints((prev) =>
          prev.map((s) => (sameId(s.id, editingId) ? data : s)),
        );
        resetForm();
        showNotice(`Updated "${data.name}"`, 'ok');
      } catch (err) {
        if (snapshot) {
          setSprints((prev) =>
            prev.map((s) => (sameId(s.id, editingId) ? snapshot : s)),
          );
        }
        showNotice(getErrorMessage(err), 'error');
      }
      return;
    }

    const tempId = Date.now();
    const optimistic = { id: tempId, ...payload, actionItems: [] };
    setSprints((prev) => [...prev, optimistic]);
    resetForm();
    try {
      const { data } = await addSprint(payload, store);
      setSprints((prev) => prev.map((s) => (sameId(s.id, tempId) ? data : s)));
      showNotice(`Created "${data.name}"`, 'ok');
    } catch (err) {
      setSprints((prev) => prev.filter((s) => !sameId(s.id, tempId)));
      showNotice(getErrorMessage(err), 'error');
    }
  }

  async function onCycleStatus(sprint) {
    const idx = STATUSES.indexOf(sprint.status);
    const nextStatus = STATUSES[(idx + 1) % STATUSES.length];
    const snapshot = sprint;
    const payload = {
      name: sprint.name,
      goal: sprint.goal,
      status: nextStatus,
      capacity: sprint.capacity ?? null,
      startDate: toInputDate(sprint.startDate) || todayInput(),
      endDate: toInputDate(sprint.endDate) || plusDaysInput(14),
    };
    setSprints((prev) =>
      prev.map((s) => (sameId(s.id, sprint.id) ? { ...s, status: nextStatus } : s)),
    );
    try {
      const { data } = await updateSprint(sprint.id, payload, store);
      setSprints((prev) => prev.map((s) => (sameId(s.id, sprint.id) ? data : s)));
      showNotice(`Moved "${sprint.name}" to ${nextStatus}`, 'ok');
    } catch (err) {
      setSprints((prev) => prev.map((s) => (sameId(s.id, sprint.id) ? snapshot : s)));
      showNotice(getErrorMessage(err), 'error');
    }
  }

  function onEdit(sprint) {
    setFormError(null);
    setEditingId(sprint.id);
    setForm({
      name: sprint.name,
      goal: sprint.goal,
      status: sprint.status,
      capacity: sprint.capacity ?? '',
      startDate: toInputDate(sprint.startDate) || todayInput(),
      endDate: toInputDate(sprint.endDate) || plusDaysInput(14),
    });
    railRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
    window.setTimeout(() => nameInputRef.current?.focus(), 80);
  }

  function requestDelete(id) {
    clearTimeout(confirmTimerRef.current);
    setConfirmDeleteId(id);
    confirmTimerRef.current = window.setTimeout(() => setConfirmDeleteId(null), 4000);
  }

  async function confirmDelete(id) {
    clearTimeout(confirmTimerRef.current);
    setConfirmDeleteId(null);
    const snapshot = sprints.find((s) => sameId(s.id, id));
    if (!snapshot) return;
    setSprints((prev) => prev.filter((s) => !sameId(s.id, id)));
    if (sameId(editingId, id)) resetForm();
    try {
      await deleteSprint(id, store);
      showNotice(`Deleted "${snapshot.name}"`, 'ok');
    } catch (err) {
      setSprints((prev) => [...prev, snapshot]);
      showNotice(getErrorMessage(err), 'error');
    }
  }

  function onSearchKeyDown(e) {
    if (!suggestOpen || suggestions.length === 0) {
      if (e.key === 'Escape') {
        setSuggestOpen(false);
        searchInputRef.current?.blur();
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((i) => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === 'Enter' && highlightIdx >= 0 && suggestions[highlightIdx]) {
      e.preventDefault();
      const chosen = suggestions[highlightIdx];
      setSearch(chosen.name);
      setSuggestOpen(false);
      setDetailSprint(chosen);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setSuggestOpen(false);
      setHighlightIdx(-1);
    }
  }

  const storePath = store === 'mongo' ? '/mongo/sprints' : '/sprints';

  if (loading && sprints.length === 0 && !error) {
    return (
      <div className="boot" role="status">
        <div className="boot-console">
          <div className="boot-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div className="boot-copy">
            <p>Loading sprints from API</p>
            <span>GET {storePath}…</span>
          </div>
          <div className="boot-track" aria-hidden="true">
            <span />
          </div>
        </div>
      </div>
    );
  }

  return (
    <main className="room" id="main-content">
      <header className="topbar">
        <div className="brand">
          <div>
            <p className="brand-kicker">Workspace</p>
            <h1>Sprint Control</h1>
          </div>
        </div>
        <div className="topbar-right">
          <div className="hud" role="group" aria-label="Sprint statistics and quick filter">
            <button
              type="button"
              className={`hud-cell hud-cell-btn${filter === 'all' ? ' is-active' : ''}`}
              aria-pressed={filter === 'all'}
              onClick={() => setFilter('all')}
            >
              <span className="hud-label">Total</span>
              <span className="hud-value">{stats.total}</span>
            </button>
            <button
              type="button"
              className={`hud-cell hud-cell-btn${filter === 'planned' ? ' is-active' : ''}`}
              aria-pressed={filter === 'planned'}
              onClick={() => setFilter((f) => (f === 'planned' ? 'all' : 'planned'))}
            >
              <span className="hud-label">Planned</span>
              <span className="hud-value">{stats.planned}</span>
            </button>
            <button
              type="button"
              className={`hud-cell hud-cell-btn hud-cell--live${filter === 'active' ? ' is-active' : ''}`}
              aria-pressed={filter === 'active'}
              onClick={() => setFilter((f) => (f === 'active' ? 'all' : 'active'))}
            >
              <span className="hud-label">Active</span>
              <span className="hud-value">{stats.active}</span>
            </button>
            <button
              type="button"
              className={`hud-cell hud-cell-btn${filter === 'done' ? ' is-active' : ''}`}
              aria-pressed={filter === 'done'}
              onClick={() => setFilter((f) => (f === 'done' ? 'all' : 'done'))}
            >
              <span className="hud-label">Done</span>
              <span className="hud-value">{stats.done}</span>
            </button>
          </div>
        </div>
      </header>

      <RetroTip />

      {notice && (
        <div
          className={`banner ${notice.tone === 'ok' ? 'banner--ok' : 'banner--error'} toast-banner room-banner`}
          role="status"
        >
          <span className="toast-banner-text">
            {notice.tone === 'ok' && <IconCheck size={15} />}
            {notice.text}
          </span>
          <button
            type="button"
            className="btn btn-ghost btn--icon"
            aria-label="Dismiss notification"
            onClick={() => setNotice(null)}
          >
            <IconClose size={14} />
          </button>
        </div>
      )}

      <div className="workspace">
        <aside
          ref={railRef}
          className={`rail${editingId !== null ? ' rail--editing' : ''}`}
          aria-labelledby="compose-title"
        >
          <div className="rail-head">
            <p className="rail-tag">{editingId ? 'Edit mode' : 'Composer'}</p>
            <h2 id="compose-title">{editingId ? 'Edit sprint' : 'Compose sprint'}</h2>
            <p>{editingId ? 'Update sprint fields on server' : `POST to ${storePath}`}</p>
          </div>

          <form className="compose" onSubmit={onSubmit}>
            <label>
              Name
              <input
                ref={nameInputRef}
                name="name"
                value={form.name}
                onChange={onChange}
                placeholder="Sprint 3"
                required
              />
            </label>
            <label>
              Goal
              <textarea
                name="goal"
                value={form.goal}
                onChange={onChange}
                placeholder="Connect React to API"
                rows={3}
                required
              />
            </label>
            <div className="compose-row">
              <label>
                Status
                <select name="status" value={form.status} onChange={onChange}>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Capacity
                <input
                  name="capacity"
                  type="number"
                  min="0"
                  step="1"
                  value={form.capacity}
                  onChange={onChange}
                  placeholder="40"
                />
              </label>
            </div>
            <div className="compose-row">
              <label>
                Start date
                <input
                  name="startDate"
                  type="date"
                  value={form.startDate}
                  onChange={onChange}
                  required
                />
              </label>
              <label>
                End date
                <input
                  name="endDate"
                  type="date"
                  value={form.endDate}
                  onChange={onChange}
                  required
                />
              </label>
            </div>

            <div className="duration-row">
              <span className={`duration-meta${formDuration !== null && formDuration < 0 ? ' is-bad' : ''}`}>
                {formDuration === null
                  ? 'Select dates'
                  : formDuration < 0
                    ? 'Invalid range'
                    : `Duration: ${formDuration}d`}
              </span>
              <div className="duration-chips" role="group" aria-label="Quick sprint duration">
                {QUICK_DURATIONS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={`duration-chip${formDuration === d ? ' is-on' : ''}`}
                    onClick={() => applyQuickDuration(d)}
                  >
                    +{d}d
                  </button>
                ))}
              </div>
            </div>

            {formError && (
              <p className="banner banner--error" role="alert" style={{ marginBottom: 0 }}>
                {formError}
              </p>
            )}

            <div className="compose-actions">
              <button type="submit" className="btn btn-main">
                {editingId === null && <IconPlus size={15} />}
                {editingId ? 'Save changes' : 'Add sprint'}
              </button>
              {editingId !== null && (
                <button type="button" className="btn btn-quiet" onClick={resetForm}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </aside>

        <section className="stage" aria-labelledby="board-title">
          <div className="stage-bar">
            <div className="stage-bar-top">
              <div>
                <h2 id="board-title">Sprint board</h2>
                <p>
                  {visibleSprints.length} shown
                  {loading ? ' · syncing…' : ''}
                </p>
              </div>
              <div className="seg" role="group" aria-label="Data store">
                {STORES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`seg-btn${store === s.id ? ' is-on' : ''}`}
                    aria-pressed={store === s.id}
                    onClick={() => onStoreChange(s.id)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="stage-tools">
              <div className="sprint-search" ref={searchWrapRef}>
                <label className="sprint-search__label" htmlFor="sprint-search-input">
                  <span className="visually-hidden">Search</span>
                </label>
                <div className="sprint-search__box">
                  <span className="sprint-search__icon" aria-hidden="true">
                    <IconSearch size={15} />
                  </span>
                  <input
                    ref={searchInputRef}
                    id="sprint-search-input"
                    className="sprint-search__input"
                    type="search"
                    value={search}
                    autoComplete="off"
                    aria-autocomplete="list"
                    aria-controls="sprint-search-suggest"
                    aria-expanded={suggestOpen && suggestions.length > 0}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setSuggestOpen(true);
                      setHighlightIdx(-1);
                    }}
                    onFocus={() => {
                      setSuggestOpen(true);
                      setHighlightIdx(-1);
                    }}
                    onKeyDown={onSearchKeyDown}
                    placeholder="Search by name or goal…"
                  />
                  {!search ? (
                    <kbd className="search-kbd" title="Press / to search">
                      /
                    </kbd>
                  ) : (
                    <button
                      type="button"
                      className="sprint-search__clear"
                      aria-label="Clear search"
                      onClick={() => {
                        setSearch('');
                        setSuggestOpen(false);
                      }}
                    >
                      <IconClose size={14} />
                    </button>
                  )}
                </div>
                {suggestOpen && suggestions.length > 0 && (
                  <ul
                    id="sprint-search-suggest"
                    className="sprint-search__suggest"
                    role="listbox"
                    aria-label="Sprint suggestions"
                  >
                    {suggestions.map((s, idx) => (
                      <li key={s.id} role="option" aria-selected={idx === highlightIdx}>
                        <button
                          type="button"
                          className={`sprint-search__option${idx === highlightIdx ? ' is-highlighted' : ''}`}
                          onClick={() => {
                            setSearch(s.name);
                            setSuggestOpen(false);
                            setDetailSprint(s);
                          }}
                        >
                          <strong>{s.name}</strong>
                          <span>{s.goal}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="seg" role="group" aria-label="Filter by status">
                {FILTERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`seg-btn${filter === s ? ' is-on' : ''}`}
                    aria-pressed={filter === s}
                    onClick={() => setFilter(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className={`seg-btn fav-toggle${favoritesOnly ? ' is-on' : ''}`}
                aria-pressed={favoritesOnly}
                onClick={() => setFavoritesOnly((v) => !v)}
              >
                <IconHeart size={14} filled={favoritesOnly} />
                Favorites{favCountInStore > 0 ? ` (${favCountInStore})` : ''}
              </button>

              <select
                className="sort-select"
                aria-label="Sort sprints"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="default">Order: default</option>
                <option value="date">Sort: start date</option>
                <option value="capacity">Sort: capacity</option>
                <option value="favorites">Sort: favorites</option>
              </select>
            </div>

            {hasActiveFilters && (
              <div className="active-filters" aria-label="Active filters">
                {filter !== 'all' && (
                  <button
                    type="button"
                    className="filter-chip"
                    onClick={() => setFilter('all')}
                  >
                    Status: {filter}
                    <IconClose size={12} />
                  </button>
                )}
                {search.trim() !== '' && (
                  <button
                    type="button"
                    className="filter-chip"
                    onClick={() => setSearch('')}
                  >
                    Search: “{search.trim()}”
                    <IconClose size={12} />
                  </button>
                )}
                {favoritesOnly && (
                  <button
                    type="button"
                    className="filter-chip"
                    onClick={() => setFavoritesOnly(false)}
                  >
                    Favorites only
                    <IconClose size={12} />
                  </button>
                )}
                {sortBy !== 'default' && (
                  <button
                    type="button"
                    className="filter-chip"
                    onClick={() => setSortBy('default')}
                  >
                    Sort: {SORT_LABELS[sortBy]}
                    <IconClose size={12} />
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn--sm filter-reset-btn"
                  onClick={resetAllFilters}
                >
                  Reset all
                </button>
              </div>
            )}
          </div>

          {error && (
            <div className="banner banner--error" role="alert">
              <span>{error}</span>
              <button type="button" className="btn btn-quiet btn--sm" onClick={loadList}>
                Retry
              </button>
            </div>
          )}

          <ul className="lanes sprint-board__list">
            {!error && visibleSprints.length === 0 && (
              <li className="empty">
                <strong>No sprints here</strong>
                <span>
                  {favoritesOnly
                    ? 'Star a sprint to pin it in Favorites.'
                    : 'Try another filter or compose a new sprint.'}
                </span>
                {hasActiveFilters && (
                  <button type="button" className="btn btn-quiet btn--sm" onClick={resetAllFilters}>
                    Clear filters
                  </button>
                )}
              </li>
            )}
            {visibleSprints.map((sprint, index) => {
              const cap =
                sprint.capacity === null || sprint.capacity === undefined
                  ? null
                  : sprint.capacity;
              const capPct =
                cap === null ? 0 : Math.min(100, Math.round((cap / 60) * 100));
              const fav = favoriteSet.has(sprintKey(store, sprint.id));
              const health = Number(healthMap[sprintKey(store, sprint.id)] || 0);
              const days = diffDays(sprint.startDate, sprint.endDate);
              const items = Array.isArray(sprint.actionItems) ? sprint.actionItems : [];
              const doneItems = items.filter((item) => item.done).length;
              const isEditing = sameId(editingId, sprint.id);
              const isConfirmingDelete = sameId(confirmDeleteId, sprint.id);

              return (
                <li
                  key={sprint.id}
                  className={`ticket ticket--${sprint.status}${
                    isEditing ? ' is-editing' : ''
                  }${fav ? ' ticket--fav' : ''}`}
                  style={{ '--delay': `${index * 35}ms` }}
                >
                  <div className="ticket-top">
                    <div className="ticket-meta">
                      <h3>{sprint.name}</h3>
                      <button
                        type="button"
                        className={`pill pill--${sprint.status} pill--interactive`}
                        title="Click to cycle status"
                        onClick={() => onCycleStatus(sprint)}
                      >
                        {sprint.status}
                      </button>
                      {isEditing && <span className="editing-badge">Editing</span>}
                    </div>
                    <button
                      type="button"
                      className={`ticket__fav${fav ? ' is-on' : ''}${sameId(popFavId, sprint.id) ? ' is-pop' : ''}`}
                      aria-pressed={fav}
                      aria-label={fav ? 'Remove from favorites' : 'Add to favorites'}
                      onClick={() => toggleFavorite(sprint.id)}
                    >
                      <IconHeart size={15} filled={fav} />
                    </button>
                  </div>

                  <div className="ticket-body">
                    <p className="ticket-goal">{sprint.goal}</p>

                    <div className="ticket-facts">
                      <p className="ticket-dates">
                        {toInputDate(sprint.startDate)} → {toInputDate(sprint.endDate)}
                        {days !== null && days >= 0 ? ` · ${days}d` : ''}
                      </p>
                      {items.length > 0 && (
                        <span className="ticket-items-badge">
                          {doneItems}/{items.length} items
                        </span>
                      )}
                      {health > 0 && (
                        <span className="ticket-health-badge">
                          <IconStar size={13} filled />
                          {health}/5
                        </span>
                      )}
                      <div className="ticket-cap">
                        <div className="ticket-cap-row">
                          <span>Capacity</span>
                          <b>{cap === null ? '—' : `${cap} pts`}</b>
                        </div>
                        <div className="cap-track" aria-hidden="true">
                          <span className="cap-fill" style={{ width: `${capPct}%` }} />
                        </div>
                      </div>
                    </div>

                    <ActionItems
                      sprintId={sprint.id}
                      store={store}
                      items={items}
                      onItemsChange={(next) => {
                        setSprints((prev) =>
                          prev.map((row) =>
                            sameId(row.id, sprint.id) ? { ...row, actionItems: next } : row,
                          ),
                        );
                      }}
                    />
                  </div>

                  <div className="ticket-actions">
                    <button
                      type="button"
                      className="btn btn-main btn--sm"
                      onClick={() =>
                        navigate(`/sprints/${sprint.id}/retro?store=${store}`)
                      }
                    >
                      Open retro
                      <IconArrowRight size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-quiet btn--sm"
                      onClick={() => setDetailSprint(sprint)}
                    >
                      <IconInfo size={14} />
                      Details
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn--sm"
                      onClick={() => onEdit(sprint)}
                    >
                      <IconEdit size={14} />
                      Edit
                    </button>

                    <div className="ticket-delete-slot">
                      {isConfirmingDelete ? (
                        <span className="confirm-group" role="group" aria-label="Confirm delete">
                          <button
                            type="button"
                            className="btn btn-kill-solid btn--sm"
                            onClick={() => confirmDelete(sprint.id)}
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
                          className="btn btn-kill btn--sm"
                          title={
                            isFacilitator
                              ? 'Delete sprint'
                              : 'Facilitator role required on server'
                          }
                          onClick={() => requestDelete(sprint.id)}
                        >
                          <IconTrash size={14} />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {detailSprint && (
        <SprintModal
          sprint={detailSprint}
          health={Number(healthMap[sprintKey(store, detailSprint.id)] || 0)}
          onHealthChange={(value) => setHealth(detailSprint.id, value)}
          onClose={() => setDetailSprint(null)}
          onOpenRetro={() => {
            const id = detailSprint.id;
            setDetailSprint(null);
            navigate(`/sprints/${id}/retro?store=${store}`);
          }}
        />
      )}
    </main>
  );
}
