import { AlertTriangle, Users, Siren, PackageCheck } from 'lucide-react';

export default function MetricsOverview({ stats, loading }) {
  if (loading && !stats) {
    return (
      <section className="metrics-grid" aria-label="Operational Summary">
        {[1, 2, 3, 4].map((slot) => (
          <div key={slot} className="metric-card skeleton-card" />
        ))}
      </section>
    );
  }

  const incidents = stats?.incidents || {
    totalIncidents: 0,
    activeIncidents: 0,
    criticalActive: 0,
    totalAffectedActive: 0,
    byStatus: {},
    byDisasterType: [],
  };

  const resources = stats?.resources || {
    totalHubs: 0,
    availableHubs: 0,
    totalCapacity: 0,
    totalUsed: 0,
    totalAvailable: 0,
  };

  const utilizationPct =
    resources.totalCapacity > 0
      ? Math.round((resources.totalUsed / resources.totalCapacity) * 100)
      : 0;

  return (
    <section className="metrics-section" aria-label="Operational Summary">
      <div className="metrics-grid">
        <article className="metric-card">
          <div className="metric-head">
            <span className="metric-label">Active Incidents</span>
            <Siren size={18} className="metric-icon text-blue" />
          </div>
          <div className="metric-value">{incidents.activeIncidents}</div>
          <div className="metric-sub">
            {incidents.byStatus?.Reported || 0} reported · {incidents.byStatus?.Dispatched || 0}{' '}
            dispatched
          </div>
        </article>

        <article className="metric-card metric-card-alert">
          <div className="metric-head">
            <span className="metric-label">Critical Unresolved</span>
            <AlertTriangle size={18} className="metric-icon text-red" />
          </div>
          <div className="metric-value">{incidents.criticalActive}</div>
          <div className="metric-sub">
            {incidents.byStatus?.Verified || 0} verified awaiting dispatch
          </div>
        </article>

        <article className="metric-card">
          <div className="metric-head">
            <span className="metric-label">People Impacted (Active)</span>
            <Users size={18} className="metric-icon text-amber" />
          </div>
          <div className="metric-value">{incidents.totalAffectedActive.toLocaleString()}</div>
          <div className="metric-sub">
            Across {incidents.totalIncidents} total logged incident(s)
          </div>
        </article>

        <article className="metric-card">
          <div className="metric-head">
            <span className="metric-label">Available Supply &amp; Beds</span>
            <PackageCheck size={18} className="metric-icon text-green" />
          </div>
          <div className="metric-value">{resources.totalAvailable.toLocaleString()}</div>
          <div className="metric-sub">
            {resources.availableHubs}/{resources.totalHubs} hubs active ({utilizationPct}% used)
          </div>
        </article>
      </div>

      {incidents.byDisasterType?.length > 0 && (
        <div className="type-strip">
          <span className="type-strip-label">Active Incident Mix:</span>
          <div className="type-chips">
            {incidents.byDisasterType.map((item) => (
              <span key={item.type} className="type-chip">
                {item.type}: <strong>{item.count}</strong>
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
