import { Search, RotateCcw } from 'lucide-react';
import {
  INCIDENT_STATUSES,
  INCIDENT_SEVERITIES,
  DISASTER_TYPES,
} from '../utils/formatters';

export default function IncidentFilters({ filters, zones = [], onChange, onReset }) {
  const handleField = (field) => (event) => {
    onChange({ ...filters, [field]: event.target.value, page: 1 });
  };

  const hasActiveFilters =
    filters.search ||
    filters.status ||
    filters.severity ||
    filters.disasterType ||
    filters.zone ||
    filters.sort !== 'newest';

  return (
    <div className="filters-bar">
      <div className="search-input-wrap">
        <Search size={16} className="search-icon" />
        <input
          type="text"
          className="input search-input"
          placeholder="Search title, zone, address, or reporter..."
          value={filters.search}
          onChange={handleField('search')}
        />
      </div>

      <select
        className="select"
        aria-label="Filter by status"
        value={filters.status}
        onChange={handleField('status')}
      >
        <option value="">All Statuses</option>
        {INCIDENT_STATUSES.map((status) => (
          <option key={status} value={status}>
            {status}
          </option>
        ))}
      </select>

      <select
        className="select"
        aria-label="Filter by severity"
        value={filters.severity}
        onChange={handleField('severity')}
      >
        <option value="">All Severities</option>
        {INCIDENT_SEVERITIES.map((severity) => (
          <option key={severity} value={severity}>
            {severity}
          </option>
        ))}
      </select>

      <select
        className="select"
        aria-label="Filter by disaster type"
        value={filters.disasterType}
        onChange={handleField('disasterType')}
      >
        <option value="">All Disasters</option>
        {DISASTER_TYPES.map((type) => (
          <option key={type} value={type}>
            {type}
          </option>
        ))}
      </select>

      <select
        className="select"
        aria-label="Filter by zone"
        value={filters.zone}
        onChange={handleField('zone')}
      >
        <option value="">All Zones</option>
        {zones.map((zone) => (
          <option key={zone} value={zone}>
            {zone}
          </option>
        ))}
      </select>

      <select
        className="select"
        aria-label="Sort incidents"
        value={filters.sort}
        onChange={handleField('sort')}
      >
        <option value="newest">Sort: Newest</option>
        <option value="severity">Sort: Highest Severity</option>
        <option value="affected">Sort: Most Affected</option>
      </select>

      {hasActiveFilters && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>
          <RotateCcw size={14} />
          Reset
        </button>
      )}
    </div>
  );
}
