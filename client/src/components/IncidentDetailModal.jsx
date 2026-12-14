import { useEffect, useState } from 'react';
import {
  X,
  MapPin,
  Users,
  Phone,
  Package,
  Send,
  RotateCcw,
  Clock,
  Lock,
} from 'lucide-react';
import { incidentsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  ALLOWED_TRANSITIONS,
  formatDateTime,
  getBadgeClass,
} from '../utils/formatters';

export default function IncidentDetailModal({
  incidentId,
  resources = [],
  onClose,
  onUpdated,
  onOpenAuthModal,
  onNotify,
}) {
  const { isAuthenticated } = useAuth();
  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Status transition form state
  const [statusNote, setStatusNote] = useState('');
  const [releaseOnResolve, setReleaseOnResolve] = useState(true);
  const [statusSubmitting, setStatusSubmitting] = useState(false);

  // Resource dispatch form state
  const dispatchableResources = resources.filter(
    (r) => r.status !== 'Offline' && r.capacityTotal - r.capacityUsed > 0
  );
  const [selectedResourceId, setSelectedResourceId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [dispatchNote, setDispatchNote] = useState('');
  const [dispatchSubmitting, setDispatchSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadIncident() {
      setLoading(true);
      setError('');
      try {
        const res = await incidentsApi.getById(incidentId);
        if (active) {
          setIncident(res.data);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load incident details');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    loadIncident();
    return () => {
      active = false;
    };
  }, [incidentId]);

  useEffect(() => {
    if (dispatchableResources.length === 0) {
      if (selectedResourceId !== '') {
        setSelectedResourceId('');
      }
      return;
    }
    const stillAvailable = dispatchableResources.some((r) => r._id === selectedResourceId);
    if (!stillAvailable) {
      setSelectedResourceId(dispatchableResources[0]._id);
    }
  }, [dispatchableResources, selectedResourceId]);

  const selectedHub = dispatchableResources.find((r) => r._id === selectedResourceId);
  const maxDispatchQty = selectedHub
    ? Math.max(0, selectedHub.capacityTotal - selectedHub.capacityUsed)
    : 0;

  const handleStatusChange = async (nextStatus) => {
    setError('');
    setStatusSubmitting(true);
    try {
      const res = await incidentsApi.updateStatus(incident._id, {
        status: nextStatus,
        note: statusNote.trim(),
        releaseResources: nextStatus === 'Resolved' ? releaseOnResolve : false,
      });
      setIncident(res.data);
      setStatusNote('');
      onNotify(`Incident transitioned to ${nextStatus}`);
      await onUpdated();
    } catch (err) {
      setError(err.message || 'Failed to update status');
    } finally {
      setStatusSubmitting(false);
    }
  };

  const handleDispatch = async (event) => {
    event.preventDefault();
    if (!selectedResourceId) return;
    setError('');
    setDispatchSubmitting(true);

    try {
      const res = await incidentsApi.dispatch(incident._id, {
        resourceId: selectedResourceId,
        quantity: Number(quantity),
        note: dispatchNote.trim(),
      });
      setIncident(res.data.incident);
      setDispatchNote('');
      setQuantity('1');
      onNotify(
        `Dispatched ${quantity} ${res.data.resource.unit} from ${res.data.resource.name}`
      );
      await onUpdated();
    } catch (err) {
      setError(err.message || 'Resource dispatch failed');
    } finally {
      setDispatchSubmitting(false);
    }
  };

  const handleReleaseAllocation = async (allocationId) => {
    setError('');
    try {
      const res = await incidentsApi.releaseAllocation(incident._id, allocationId);
      setIncident(res.data.incident);
      onNotify('Allocation released back to hub capacity');
      await onUpdated();
    } catch (err) {
      setError(err.message || 'Unable to release allocation');
    }
  };

  const allowedNextStatuses = incident ? ALLOWED_TRANSITIONS[incident.status] || [] : [];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal modal-lg"
        role="dialog"
        aria-modal="true"
        aria-label="Incident Operations Detail"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <h2>Incident Operations Console</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {loading ? (
            <p className="muted">Loading incident telemetry...</p>
          ) : !incident ? (
            <div className="alert alert-error">{error || 'Incident not found'}</div>
          ) : (
            <div className="detail-layout">
              {error && <div className="alert alert-error">{error}</div>}

              <div className="detail-summary">
                <div className="card-badges">
                  <span className={getBadgeClass('severity', incident.severity)}>
                    {incident.severity}
                  </span>
                  <span className={getBadgeClass('status', incident.status)}>
                    {incident.status}
                  </span>
                  <span className="badge badge-neutral">{incident.disasterType}</span>
                </div>

                <h3>{incident.title}</h3>
                <p className="detail-description">{incident.description}</p>

                <div className="detail-meta-grid">
                  <div>
                    <MapPin size={15} />
                    <span>
                      <strong>{incident.location?.zone}</strong> — {incident.location?.address}
                      {incident.location?.coordinates?.lat != null &&
                        ` (${incident.location.coordinates.lat}, ${incident.location.coordinates.lng})`}
                    </span>
                  </div>
                  <div>
                    <Users size={15} />
                    <span>
                      <strong>{incident.affectedCount}</strong> estimated affected people
                    </span>
                  </div>
                  <div>
                    <Phone size={15} />
                    <span>
                      Reporter: <strong>{incident.reporter?.name}</strong> (
                      {incident.reporter?.contact})
                    </span>
                  </div>
                </div>
              </div>

              <div className="detail-section">
                <h4>
                  <Package size={16} /> Resource Allocations ({incident.allocations?.length || 0})
                </h4>
                {!incident.allocations?.length ? (
                  <p className="muted">No shelter beds or supply hubs allocated yet.</p>
                ) : (
                  <div className="allocation-list">
                    {incident.allocations.map((alloc) => (
                      <div
                        key={alloc._id}
                        className={`allocation-item ${alloc.released ? 'allocation-released' : ''}`}
                      >
                        <div>
                          <strong>{alloc.resourceName}</strong>
                          <span className="allocation-sub">
                            {alloc.quantity} {alloc.unit} · {alloc.category} ·{' '}
                            {formatDateTime(alloc.allocatedAt)}
                          </span>
                        </div>
                        <div className="allocation-actions">
                          {alloc.released ? (
                            <span className="badge badge-neutral">Released</span>
                          ) : isAuthenticated ? (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => handleReleaseAllocation(alloc._id)}
                            >
                              <RotateCcw size={13} />
                              Release Units
                            </button>
                          ) : (
                            <span className="badge badge-status-dispatched">Active</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {!isAuthenticated ? (
                <div className="auth-gate-box">
                  <Lock size={18} />
                  <div>
                    <strong>Coordinator Sign-In Required for Triage &amp; Dispatch</strong>
                    <p>
                      Public users can inspect status and submit SOS alerts. Sign in as a
                      coordinator to verify, dispatch shelter/supply units, or resolve incidents.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={onOpenAuthModal}
                  >
                    Sign In
                  </button>
                </div>
              ) : (
                <div className="coordinator-panels">
                  <div className="detail-section">
                    <h4>Triage &amp; Status Workflow</h4>
                    <label className="field">
                      <span>Operational Note (optional)</span>
                      <input
                        type="text"
                        className="input"
                        placeholder="Add verification findings or resolution summary..."
                        value={statusNote}
                        onChange={(e) => setStatusNote(e.target.value)}
                      />
                    </label>

                    {allowedNextStatuses.includes('Resolved') &&
                      incident.allocations?.some((a) => !a.released) && (
                        <label className="checkbox-row">
                          <input
                            type="checkbox"
                            checked={releaseOnResolve}
                            onChange={(e) => setReleaseOnResolve(e.target.checked)}
                          />
                          <span>
                            Automatically release active resource allocations back to hubs on
                            Resolve
                          </span>
                        </label>
                      )}

                    <div className="action-chip-row">
                      {allowedNextStatuses.map((nextStatus) => (
                        <button
                          key={nextStatus}
                          type="button"
                          className={`btn btn-sm ${
                            nextStatus === 'Resolved' ? 'btn-success' : 'btn-secondary'
                          }`}
                          disabled={statusSubmitting}
                          onClick={() => handleStatusChange(nextStatus)}
                        >
                          Mark as {nextStatus}
                        </button>
                      ))}
                    </div>
                  </div>

                  {incident.status !== 'Resolved' && (
                    <div className="detail-section">
                      <h4>Dispatch Shelter or Supply Hub</h4>
                      {!dispatchableResources.length ? (
                        <p className="muted">
                          No online relief hubs currently have spare capacity available.
                        </p>
                      ) : (
                        <form onSubmit={handleDispatch} className="form-stack">
                          <label className="field">
                            <span>Select Resource Hub</span>
                            <select
                              className="select"
                              value={selectedResourceId}
                              onChange={(e) => {
                                setSelectedResourceId(e.target.value);
                                setQuantity('1');
                              }}
                            >
                              {dispatchableResources.map((hub) => {
                                const avail = hub.capacityTotal - hub.capacityUsed;
                                return (
                                  <option key={hub._id} value={hub._id}>
                                    [{hub.zone}] {hub.name} — {avail} {hub.unit} available (
                                    {hub.category})
                                  </option>
                                );
                              })}
                            </select>
                          </label>

                          <div className="field-row">
                            <label className="field">
                              <span>
                                Quantity ({selectedHub?.unit || 'units'} · max {maxDispatchQty})
                              </span>
                              <input
                                type="number"
                                className="input"
                                required
                                min={1}
                                max={Math.max(1, maxDispatchQty)}
                                value={quantity}
                                onChange={(e) => setQuantity(e.target.value)}
                              />
                            </label>

                            <label className="field">
                              <span>Dispatch Instruction (optional)</span>
                              <input
                                type="text"
                                className="input"
                                placeholder="e.g. Deploy to East Gate staging area"
                                value={dispatchNote}
                                onChange={(e) => setDispatchNote(e.target.value)}
                              />
                            </label>
                          </div>

                          <button
                            type="submit"
                            className="btn btn-primary btn-sm"
                            disabled={dispatchSubmitting}
                          >
                            <Send size={14} />
                            {dispatchSubmitting ? 'Dispatching...' : 'Confirm Atomic Dispatch'}
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="detail-section">
                <h4>
                  <Clock size={16} /> Audit Timeline
                </h4>
                <ol className="timeline">
                  {[...(incident.timeline || [])].reverse().map((entry) => (
                    <li key={entry._id} className="timeline-item">
                      <div className="timeline-head">
                        <span className={getBadgeClass('status', entry.status)}>
                          {entry.status}
                        </span>
                        <span className="timeline-actor">{entry.actorName}</span>
                        <span className="timeline-time">{formatDateTime(entry.timestamp)}</span>
                      </div>
                      <p className="timeline-note">{entry.note}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
