import { useState } from 'react';
import { Plus, Search, MapPin, Phone, Pencil, Trash2, Power } from 'lucide-react';
import { resourcesApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  RESOURCE_CATEGORIES,
  RESOURCE_STATUSES,
  getBadgeClass,
} from '../utils/formatters';
import ResourceFormModal from './ResourceFormModal';

export default function ResourcesPanel({
  resources = [],
  loading,
  onRefresh,
  onNotify,
  onOpenAuthModal,
}) {
  const { isAuthenticated } = useAuth();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [editingResource, setEditingResource] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const filtered = resources.filter((item) => {
    if (category && item.category !== category) return false;
    if (status && item.status !== status) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${item.name} ${item.zone} ${item.address}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleToggleOffline = async (hub) => {
    try {
      const makeOffline = hub.status !== 'Offline';
      await resourcesApi.update(hub._id, { offline: makeOffline });
      onNotify(`${hub.name} is now ${makeOffline ? 'Offline' : 'Online'}`);
      await onRefresh();
    } catch (err) {
      onNotify(err.message || 'Unable to update hub status', 'error');
    }
  };

  const handleDelete = async (hub) => {
    try {
      await resourcesApi.remove(hub._id);
      setConfirmDeleteId(null);
      onNotify(`Removed ${hub.name}`);
      await onRefresh();
    } catch (err) {
      onNotify(err.message || 'Cannot delete hub', 'error');
      setConfirmDeleteId(null);
    }
  };

  return (
    <section className="panel-section" aria-label="Shelters and Resources Directory">
      <div className="panel-header">
        <div>
          <h2>Shelters &amp; Relief Resource Hubs</h2>
          <p className="muted">
            Live capacity across emergency shelters, medical units, ration depots, and rescue
            teams.
          </p>
        </div>

        {isAuthenticated ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowCreateModal(true)}
          >
            <Plus size={16} />
            Add Relief Hub
          </button>
        ) : (
          <button type="button" className="btn btn-secondary" onClick={onOpenAuthModal}>
            Sign in to Manage Hubs
          </button>
        )}
      </div>

      <div className="filters-bar">
        <div className="search-input-wrap">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            className="input search-input"
            placeholder="Search hub name, zone, or street..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="select"
          aria-label="Filter hubs by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All Categories</option>
          {RESOURCE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          className="select"
          aria-label="Filter hubs by status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All Statuses</option>
          {RESOURCE_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="resource-grid">
          {[1, 2, 3].map((slot) => (
            <div key={slot} className="card skeleton-card tall" />
          ))}
        </div>
      ) : !filtered.length ? (
        <div className="empty-state">
          <h3>No matching relief hubs</h3>
          <p>Adjust your search filters or add a new hub as a coordinator.</p>
        </div>
      ) : (
        <div className="resource-grid">
          {filtered.map((hub) => {
            const available = Math.max(0, hub.capacityTotal - hub.capacityUsed);
            const pct =
              hub.capacityTotal > 0
                ? Math.min(100, Math.round((hub.capacityUsed / hub.capacityTotal) * 100))
                : 0;

            return (
              <article key={hub._id} className="card resource-card">
                <div className="card-badges">
                  <span className={getBadgeClass('res', hub.status)}>{hub.status}</span>
                  <span className="badge badge-neutral">{hub.category}</span>
                </div>

                <h3 className="incident-title">{hub.name}</h3>

                <div className="incident-meta">
                  <span>
                    <MapPin size={14} />
                    {hub.zone} — {hub.address}
                  </span>
                  {hub.contactPhone && (
                    <span>
                      <Phone size={14} />
                      {hub.contactPhone}
                    </span>
                  )}
                </div>

                <div className="capacity-box">
                  <div className="capacity-labels">
                    <span>
                      <strong>{available}</strong> {hub.unit} free
                    </span>
                    <span className="muted">
                      {hub.capacityUsed} / {hub.capacityTotal} used ({pct}%)
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${
                        pct >= 100 ? 'fill-full' : pct >= 75 ? 'fill-limited' : 'fill-ok'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {hub.notes && <p className="resource-notes">{hub.notes}</p>}

                {isAuthenticated && (
                  <div className="card-footer">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setEditingResource(hub)}
                    >
                      <Pencil size={13} />
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleToggleOffline(hub)}
                    >
                      <Power size={13} />
                      {hub.status === 'Offline' ? 'Go Online' : 'Take Offline'}
                    </button>

                    {confirmDeleteId === hub._id ? (
                      <div className="inline-confirm ml-auto">
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(hub)}
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm ml-auto text-red"
                        onClick={() => setConfirmDeleteId(hub._id)}
                      >
                        <Trash2 size={13} />
                        Delete
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <ResourceFormModal
          onClose={() => setShowCreateModal(false)}
          onSaved={async (saved) => {
            onNotify(`Added relief hub: ${saved.name}`);
            await onRefresh();
          }}
        />
      )}

      {editingResource && (
        <ResourceFormModal
          resource={editingResource}
          onClose={() => setEditingResource(null)}
          onSaved={async (saved) => {
            onNotify(`Updated relief hub: ${saved.name}`);
            await onRefresh();
          }}
        />
      )}
    </section>
  );
}
