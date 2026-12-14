const INCIDENT_STATUSES = ['Reported', 'Verified', 'Dispatched', 'Resolved'];
const INCIDENT_SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];
const DISASTER_TYPES = [
  'Flood',
  'Earthquake',
  'Fire',
  'Cyclone',
  'Landslide',
  'Medical',
  'Infrastructure',
  'Other',
];

const ALLOWED_TRANSITIONS = Object.freeze({
  Reported: ['Verified', 'Dispatched', 'Resolved'],
  Verified: ['Dispatched', 'Resolved'],
  Dispatched: ['Verified', 'Resolved'],
  Resolved: ['Verified'],
});

function canTransitionStatus(fromStatus, toStatus) {
  if (!INCIDENT_STATUSES.includes(toStatus)) {
    return false;
  }
  if (fromStatus === toStatus) {
    return false;
  }
  return (ALLOWED_TRANSITIONS[fromStatus] || []).includes(toStatus);
}

module.exports = {
  INCIDENT_STATUSES,
  INCIDENT_SEVERITIES,
  DISASTER_TYPES,
  ALLOWED_TRANSITIONS,
  canTransitionStatus,
};
