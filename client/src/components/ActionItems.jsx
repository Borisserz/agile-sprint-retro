import { useState } from 'react';
import {
  addActionItem,
  deleteActionItem,
  getErrorMessage,
  updateActionItem,
} from '../api';
import { IconPlus, IconTrash } from './Icons';

export default function ActionItems({ sprintId, items, onItemsChange, store = 'pg' }) {
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const list = Array.isArray(items) ? items : [];
  const doneCount = list.filter((item) => item.done).length;
  const pct = list.length > 0 ? Math.round((doneCount / list.length) * 100) : 0;

  async function onAdd(e) {
    e.preventDefault();
    const nextTitle = title.trim();
    if (!nextTitle) return;
    setBusy(true);
    setError(null);
    try {
      const { data } = await addActionItem(sprintId, nextTitle, store);
      onItemsChange([...list, data]);
      setTitle('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function onToggle(item) {
    const previous = list;
    const optimistic = list.map((row) =>
      row.id === item.id ? { ...row, done: !row.done } : row,
    );
    onItemsChange(optimistic);
    try {
      const { data } = await updateActionItem(sprintId, item.id, { done: !item.done }, store);
      onItemsChange(optimistic.map((row) => (row.id === item.id ? data : row)));
    } catch (err) {
      onItemsChange(previous);
      setError(getErrorMessage(err));
    }
  }

  async function onDelete(item) {
    const previous = list;
    onItemsChange(list.filter((row) => row.id !== item.id));
    try {
      await deleteActionItem(sprintId, item.id, store);
    } catch (err) {
      onItemsChange(previous);
      setError(getErrorMessage(err));
    }
  }

  return (
    <div className="action-items">
      <div className="action-items-head">
        <p className="action-items-label">Action items</p>
        {list.length > 0 && (
          <div className="action-items-meta">
            <div className="action-items-progress" aria-hidden="true">
              <span className="action-items-bar" style={{ width: `${pct}%` }} />
            </div>
            <span className="action-items-count">
              {doneCount}/{list.length} done
            </span>
          </div>
        )}
      </div>

      {list.length > 0 && (
        <ul className="action-items-list">
          {list.map((item) => (
            <li key={item.id} className={item.done ? 'is-done' : undefined}>
              <label>
                <input
                  type="checkbox"
                  checked={Boolean(item.done)}
                  onChange={() => onToggle(item)}
                />
                <span>{item.title}</span>
              </label>
              <button
                type="button"
                className="btn btn-ghost btn--icon action-item-remove"
                aria-label="Remove"
                title="Remove action item"
                onClick={() => onDelete(item)}
              >
                <IconTrash size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form className="action-items-form" onSubmit={onAdd}>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add action item…"
          maxLength={255}
          aria-label="New action item"
        />
        <button
          type="submit"
          className="btn btn-quiet btn--sm"
          disabled={busy || !title.trim()}
        >
          <IconPlus size={14} />
          Add
        </button>
      </form>
      {error && (
        <p className="banner banner--error" role="alert" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
          {error}
        </p>
      )}
    </div>
  );
}
