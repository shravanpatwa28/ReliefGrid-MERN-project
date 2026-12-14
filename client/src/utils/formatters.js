export const INCIDENT_STATUSES = ['Reported', 'Verified', 'Dispatched', 'Resolved'];
export const INCIDENT_SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];
export const DISASTER_TYPES = [
  'Flood',
  'Earthquake',
  'Fire',
  'Cyclone',
  'Landslide',
  'Medical',
  'Infrastructure',
  'Other',
];

export const RESOURCE_CATEGORIES = [
  'Shelter',
  'Medical',
  'Food & Water',
  'Rescue Team',
  'Power & Comms',
];

export const RESOURCE_STATUSES = ['Available', 'Limited', 'Full', 'Offline'];

export const ALLOWED_TRANSITIONS = {
  Reported: ['Verified', 'Dispatched', 'Resolved'],
  Verified: ['Dispatched', 'Resolved'],
  Dispatched: ['Verified', 'Resolved'],
  Resolved: ['Verified'],
};

export function formatRelativeTime(isoString) {
  if (!isoString) return 'Just now';
  const diffMs = Date.now() - new Date(isoString).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  return new Date(isoString).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getBadgeClass(prefix, value) {
  const normalized = String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  return `badge badge-${prefix}-${normalized}`;
}
