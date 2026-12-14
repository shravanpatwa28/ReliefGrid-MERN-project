import { MapPin, Users, Clock, Package, CheckCircle, ArrowRight } from 'lucide-react';
import { formatRelativeTime, getBadgeClass } from '../utils/formatters';

export default function IncidentList({
  incidents,
  loading,
  pagination,
  isAuthenticated,
  onSelectIncident,
  onQuickVerify,
  onPageChange,
}) {
  if (loading) {
    return (
      <div className="incident-grid">
        {[1, 2, 3].map((idx) => (
          <div key={idx} className="card skeleton-card tall" />
        ))}
      </div>
    );
  }

  if (!incidents.length) {
    return (
      <div className="empty-state">
        <h3>No matching incidents found</h3>
        <p>Try clearing filters or submit a new SOS incident report if an emergency occurs.</p>
      </div>
    );
  }

  return (
    <>
      <div className="incident-grid">
        {incidents.map((incident) => {
          const activeAllocations = (incident.allocations || []).filter((a) => !a.released);

          return (
            <article key={incident._id} className="card incident-card">
              <div className="card-badges">
                <span className={getBadgeClass('severity', incident.severity)}>
                  {incident.severity}
                </span>
                <span className={getBadgeClass('status', incident.status)}>
                  {incident.status}
                </span>
                <span className="badge badge-neutral">{incident.disasterType}</span>
              </div>

              <h3 className="incident-title">{incident.title}</h3>
              <p className="incident-desc">{incident.description}</p>

              <div className="incident-meta">
                <span>
                  <MapPin size={14} />
                  {incident.location?.zone} — {incident.location?.address}
                </span>
                <span>
                  <Users size={14} />
                  {incident.affectedCount} affected · Reporter: {incident.reporter?.name}
                </span>
                <span>
                  <Clock size={14} />
                  Reported {formatRelativeTime(incident.createdAt)}
                </span>
              </div>

              {activeAllocations.length > 0 && (
                <div className="allocation-pill-row">
                  <Package size={14} />
                  <span>
                    {activeAllocations.length} active dispatch
                    {activeAllocations.length > 1 ? 'es' : ''}:{' '}
                    {activeAllocations
                      .map((a) => `${a.quantity} ${a.unit} (${a.resourceName})`)
                      .join(', ')}
                  </span>
                </div>
              )}

              <div className="card-footer">
                {isAuthenticated && incident.status === 'Reported' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onQuickVerify(incident)}
                  >
                    <CheckCircle size={14} />
                    Quick Verify
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary btn-sm ml-auto"
                  onClick={() => onSelectIncident(incident._id)}
                >
                  Inspect &amp; Dispatch
                  <ArrowRight size={14} />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {pagination && pagination.totalPages > 1 && (
        <div className="pagination">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={pagination.page <= 1}
            onClick={() => onPageChange(pagination.page - 1)}
          >
            Previous
          </button>
          <span className="pagination-info">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} incidents)
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => onPageChange(pagination.page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
