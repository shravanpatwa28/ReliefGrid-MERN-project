const RESOURCE_CATEGORIES = [
  'Shelter',
  'Medical',
  'Food & Water',
  'Rescue Team',
  'Power & Comms',
];

const RESOURCE_STATUSES = ['Available', 'Limited', 'Full', 'Offline'];

/**
 * Derives operational status from capacity utilization unless the hub is offline.
 */
function computeResourceStatus(capacityTotal, capacityUsed, currentStatus) {
  if (currentStatus === 'Offline') {
    return 'Offline';
  }
  if (capacityTotal <= 0 || capacityUsed >= capacityTotal) {
    return 'Full';
  }
  const utilization = capacityUsed / capacityTotal;
  if (utilization >= 0.75) {
    return 'Limited';
  }
  return 'Available';
}

module.exports = {
  RESOURCE_CATEGORIES,
  RESOURCE_STATUSES,
  computeResourceStatus,
};
