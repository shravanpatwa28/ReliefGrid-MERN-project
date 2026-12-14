const mongoose = require('mongoose');
const Incident = require('../models/Incident');
const ReliefResource = require('../models/ReliefResource');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../utils/regex');
const { parsePositiveInteger } = require('../middleware/validate');
const {
  INCIDENT_STATUSES,
  INCIDENT_SEVERITIES,
  DISASTER_TYPES,
  ALLOWED_TRANSITIONS,
  canTransitionStatus,
} = require('../utils/incidentTransitions');

async function releaseResourceCapacity(resourceId, quantity) {
  return ReliefResource.findOneAndUpdate(
    { _id: resourceId },
    [
      {
        $set: {
          capacityUsed: {
            $max: [0, { $subtract: ['$capacityUsed', quantity] }],
          },
        },
      },
      {
        $set: {
          status: {
            $cond: [
              { $eq: ['$status', 'Offline'] },
              'Offline',
              {
                $cond: [
                  { $gte: ['$capacityUsed', '$capacityTotal'] },
                  'Full',
                  {
                    $cond: [
                      {
                        $gte: [
                          { $divide: ['$capacityUsed', '$capacityTotal'] },
                          0.75,
                        ],
                      },
                      'Limited',
                      'Available',
                    ],
                  },
                ],
              },
            ],
          },
        },
      },
    ],
    { new: true }
  );
}

const listIncidents = asyncHandler(async (req, res) => {
  const {
    status,
    severity,
    disasterType,
    zone,
    search,
    sort = 'newest',
    page = 1,
    limit = 20,
  } = req.query;

  const filter = {};

  if (status && INCIDENT_STATUSES.includes(status)) {
    filter.status = status;
  }
  if (severity && INCIDENT_SEVERITIES.includes(severity)) {
    filter.severity = severity;
  }
  if (disasterType && DISASTER_TYPES.includes(disasterType)) {
    filter.disasterType = disasterType;
  }
  if (zone && String(zone).trim()) {
    filter['location.zone'] = new RegExp(`^${escapeRegex(String(zone).trim())}$`, 'i');
  }
  if (search && String(search).trim()) {
    const pattern = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [
      { title: pattern },
      { description: pattern },
      { 'location.zone': pattern },
      { 'location.address': pattern },
      { 'reporter.name': pattern },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  let items;
  let total;

  if (sort === 'severity') {
    const [aggResult] = await Incident.aggregate([
      { $match: filter },
      {
        $addFields: {
          severityRank: {
            $switch: {
              branches: [
                { case: { $eq: ['$severity', 'Critical'] }, then: 1 },
                { case: { $eq: ['$severity', 'High'] }, then: 2 },
                { case: { $eq: ['$severity', 'Medium'] }, then: 3 },
                { case: { $eq: ['$severity', 'Low'] }, then: 4 },
              ],
              default: 5,
            },
          },
        },
      },
      { $sort: { severityRank: 1, createdAt: -1 } },
      {
        $facet: {
          data: [{ $skip: skip }, { $limit: limitNum }, { $project: { severityRank: 0, __v: 0 } }],
          meta: [{ $count: 'total' }],
        },
      },
    ]);

    items = aggResult?.data || [];
    total = aggResult?.meta?.[0]?.total || 0;
  } else {
    const sortSpec = sort === 'affected' ? { affectedCount: -1, createdAt: -1 } : { createdAt: -1 };
    [items, total] = await Promise.all([
      Incident.find(filter).sort(sortSpec).skip(skip).limit(limitNum),
      Incident.countDocuments(filter),
    ]);
  }

  res.json({
    success: true,
    data: items,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  });
});

const getIncidentStats = asyncHandler(async (_req, res) => {
  const [incidentAgg, resourceAgg, zones] = await Promise.all([
    Incident.aggregate([
      {
        $facet: {
          overview: [
            {
              $group: {
                _id: null,
                totalIncidents: { $sum: 1 },
                activeIncidents: {
                  $sum: { $cond: [{ $ne: ['$status', 'Resolved'] }, 1, 0] },
                },
                criticalActive: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ['$severity', 'Critical'] },
                          { $ne: ['$status', 'Resolved'] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
                totalAffectedActive: {
                  $sum: {
                    $cond: [{ $ne: ['$status', 'Resolved'] }, '$affectedCount', 0],
                  },
                },
              },
            },
          ],
          byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          bySeverity: [{ $group: { _id: '$severity', count: { $sum: 1 } } }],
          byDisasterType: [
            { $group: { _id: '$disasterType', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
          ],
        },
      },
    ]),
    ReliefResource.aggregate([
      {
        $group: {
          _id: null,
          totalHubs: { $sum: 1 },
          availableHubs: {
            $sum: { $cond: [{ $in: ['$status', ['Available', 'Limited']] }, 1, 0] },
          },
          totalCapacity: { $sum: '$capacityTotal' },
          totalUsed: { $sum: '$capacityUsed' },
        },
      },
    ]),
    Incident.distinct('location.zone'),
  ]);

  const rawOverview = incidentAgg[0]?.overview?.[0] || {
    totalIncidents: 0,
    activeIncidents: 0,
    criticalActive: 0,
    totalAffectedActive: 0,
  };

  const byStatus = Object.fromEntries(INCIDENT_STATUSES.map((s) => [s, 0]));
  for (const row of incidentAgg[0]?.byStatus || []) {
    byStatus[row._id] = row.count;
  }

  const bySeverity = Object.fromEntries(INCIDENT_SEVERITIES.map((s) => [s, 0]));
  for (const row of incidentAgg[0]?.bySeverity || []) {
    bySeverity[row._id] = row.count;
  }

  const byDisasterType = (incidentAgg[0]?.byDisasterType || []).map((row) => ({
    type: row._id,
    count: row.count,
  }));

  const resourceOverview = resourceAgg[0] || {
    totalHubs: 0,
    availableHubs: 0,
    totalCapacity: 0,
    totalUsed: 0,
  };

  res.json({
    success: true,
    data: {
      incidents: {
        totalIncidents: rawOverview.totalIncidents,
        activeIncidents: rawOverview.activeIncidents,
        criticalActive: rawOverview.criticalActive,
        totalAffectedActive: rawOverview.totalAffectedActive,
        byStatus,
        bySeverity,
        byDisasterType,
      },
      resources: {
        totalHubs: resourceOverview.totalHubs,
        availableHubs: resourceOverview.availableHubs,
        totalCapacity: resourceOverview.totalCapacity,
        totalUsed: resourceOverview.totalUsed,
        totalAvailable: Math.max(0, resourceOverview.totalCapacity - resourceOverview.totalUsed),
      },
      zones: zones.filter(Boolean).sort(),
    },
  });
});

const getIncidentById = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found', 404);
  }

  res.json({
    success: true,
    data: incident,
  });
});

const createIncident = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    disasterType,
    severity = 'High',
    location,
    affectedCount = 1,
    reporter,
  } = req.body || {};

  if (!location || !location.zone || !location.address) {
    throw new AppError('Incident location zone and address are required', 400);
  }
  if (!reporter || !reporter.name || !reporter.contact) {
    throw new AppError('Reporter name and contact information are required', 400);
  }

  const parsedAffected = parsePositiveInteger(affectedCount, 'affectedCount');

  const cleanLocation = {
    zone: location.zone,
    address: location.address,
  };

  if (
    location.coordinates &&
    location.coordinates.lat !== undefined &&
    location.coordinates.lat !== '' &&
    location.coordinates.lng !== undefined &&
    location.coordinates.lng !== ''
  ) {
    cleanLocation.coordinates = {
      lat: Number(location.coordinates.lat),
      lng: Number(location.coordinates.lng),
    };
  }

  const incident = await Incident.create({
    title,
    description,
    disasterType,
    severity,
    status: 'Reported',
    location: cleanLocation,
    affectedCount: parsedAffected,
    reporter: {
      name: reporter.name,
      contact: reporter.contact,
    },
    timeline: [
      {
        status: 'Reported',
        note: `SOS report filed by ${String(reporter.name).trim()}`,
        actorName: String(reporter.name).trim(),
      },
    ],
  });

  res.status(201).json({
    success: true,
    data: incident,
  });
});

const updateIncidentStatus = asyncHandler(async (req, res) => {
  const { status, note, releaseResources = false } = req.body || {};

  if (!status || !INCIDENT_STATUSES.includes(status)) {
    throw new AppError(`Status must be one of: ${INCIDENT_STATUSES.join(', ')}`, 400);
  }

  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found', 404);
  }

  if (!canTransitionStatus(incident.status, status)) {
    const allowed = ALLOWED_TRANSITIONS[incident.status] || [];
    throw new AppError(
      `Invalid status transition from '${incident.status}' to '${status}'. Allowed: ${allowed.join(', ')}`,
      400
    );
  }

  let releasedSummary = 0;
  if (status === 'Resolved' && releaseResources) {
    const now = new Date();
    for (const allocation of incident.allocations) {
      if (!allocation.released) {
        await releaseResourceCapacity(allocation.resource, allocation.quantity);
        allocation.released = true;
        allocation.releasedAt = now;
        releasedSummary += 1;
      }
    }
  }

  incident.status = status;
  incident.resolvedAt = status === 'Resolved' ? new Date() : null;

  const defaultNote =
    status === 'Resolved' && releasedSummary > 0
      ? `Incident resolved and ${releasedSummary} active resource allocation(s) released.`
      : `Status updated to ${status}.`;

  incident.timeline.push({
    status,
    note: note && String(note).trim() ? String(note).trim() : defaultNote,
    actorName: req.user.name,
    actorId: req.user._id,
  });

  await incident.save();

  res.json({
    success: true,
    data: incident,
  });
});

const dispatchResource = asyncHandler(async (req, res) => {
  const { resourceId, quantity, note } = req.body || {};

  if (!resourceId) {
    throw new AppError('resourceId is required', 400);
  }
  if (!mongoose.isValidObjectId(resourceId)) {
    throw new AppError('Invalid resourceId format', 400);
  }

  const parsedQty = parsePositiveInteger(quantity, 'quantity');

  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found', 404);
  }
  if (incident.status === 'Resolved') {
    throw new AppError('Cannot dispatch resources to a resolved incident. Reopen it first.', 400);
  }

  // Atomically reserve capacity only if the hub is online and has sufficient remaining units
  const reservedResource = await ReliefResource.findOneAndUpdate(
    {
      _id: resourceId,
      status: { $ne: 'Offline' },
      $expr: {
        $lte: [{ $add: ['$capacityUsed', parsedQty] }, '$capacityTotal'],
      },
    },
    [
      {
        $set: {
          capacityUsed: { $add: ['$capacityUsed', parsedQty] },
        },
      },
      {
        $set: {
          status: {
            $cond: [
              { $gte: ['$capacityUsed', '$capacityTotal'] },
              'Full',
              {
                $cond: [
                  {
                    $gte: [{ $divide: ['$capacityUsed', '$capacityTotal'] }, 0.75],
                  },
                  'Limited',
                  'Available',
                ],
              },
            ],
          },
        },
      },
    ],
    { new: true }
  );

  if (!reservedResource) {
    const existingResource = await ReliefResource.findById(resourceId);
    if (!existingResource) {
      throw new AppError('Selected relief resource hub was not found', 404);
    }
    if (existingResource.status === 'Offline') {
      throw new AppError(`Hub '${existingResource.name}' is currently Offline`, 409);
    }
    const remaining = Math.max(0, existingResource.capacityTotal - existingResource.capacityUsed);
    throw new AppError(
      `Insufficient capacity at '${existingResource.name}': requested ${parsedQty} ${existingResource.unit}, only ${remaining} available`,
      409
    );
  }

  try {
    incident.allocations.push({
      resource: reservedResource._id,
      resourceName: reservedResource.name,
      category: reservedResource.category,
      unit: reservedResource.unit,
      quantity: parsedQty,
      allocatedBy: req.user._id,
    });

    incident.status = 'Dispatched';
    incident.timeline.push({
      status: 'Dispatched',
      note:
        note && String(note).trim()
          ? String(note).trim()
          : `Dispatched ${parsedQty} ${reservedResource.unit} from ${reservedResource.name}.`,
      actorName: req.user.name,
      actorId: req.user._id,
    });

    await incident.save();
  } catch (err) {
    // Compensating rollback so capacity is not leaked if saving the incident fails
    await releaseResourceCapacity(reservedResource._id, parsedQty);
    throw err;
  }

  res.json({
    success: true,
    data: {
      incident,
      resource: reservedResource,
    },
  });
});

const releaseAllocation = asyncHandler(async (req, res) => {
  const { id, allocationId } = req.params;

  const incident = await Incident.findById(id);
  if (!incident) {
    throw new AppError('Incident not found', 404);
  }

  const allocation = incident.allocations.id(allocationId);
  if (!allocation) {
    throw new AppError('Resource allocation record not found on this incident', 404);
  }
  if (allocation.released) {
    throw new AppError('This allocation has already been released', 400);
  }

  const updatedResource = await releaseResourceCapacity(allocation.resource, allocation.quantity);

  allocation.released = true;
  allocation.releasedAt = new Date();
  incident.timeline.push({
    status: incident.status,
    note: `Released ${allocation.quantity} ${allocation.unit} back to ${allocation.resourceName}.`,
    actorName: req.user.name,
    actorId: req.user._id,
  });

  await incident.save();

  res.json({
    success: true,
    data: {
      incident,
      resource: updatedResource,
    },
  });
});

module.exports = {
  listIncidents,
  getIncidentStats,
  getIncidentById,
  createIncident,
  updateIncidentStatus,
  dispatchResource,
  releaseAllocation,
};
