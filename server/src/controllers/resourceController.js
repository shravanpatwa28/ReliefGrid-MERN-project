const ReliefResource = require('../models/ReliefResource');
const Incident = require('../models/Incident');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../utils/regex');
const {
  RESOURCE_CATEGORIES,
  RESOURCE_STATUSES,
  computeResourceStatus,
} = require('../utils/resourceStatus');

const listResources = asyncHandler(async (req, res) => {
  const { category, status, zone, search } = req.query;
  const filter = {};

  if (category && RESOURCE_CATEGORIES.includes(category)) {
    filter.category = category;
  }
  if (status && RESOURCE_STATUSES.includes(status)) {
    filter.status = status;
  }
  if (zone && String(zone).trim()) {
    filter.zone = new RegExp(`^${escapeRegex(String(zone).trim())}$`, 'i');
  }
  if (search && String(search).trim()) {
    const pattern = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [{ name: pattern }, { zone: pattern }, { address: pattern }];
  }

  const resources = await ReliefResource.find(filter).sort({
    status: 1,
    zone: 1,
    name: 1,
  });

  const summary = resources.reduce(
    (acc, item) => {
      acc.totalHubs += 1;
      acc.totalCapacity += item.capacityTotal;
      acc.totalUsed += item.capacityUsed;
      acc.totalAvailable += Math.max(0, item.capacityTotal - item.capacityUsed);
      return acc;
    },
    { totalHubs: 0, totalCapacity: 0, totalUsed: 0, totalAvailable: 0 }
  );

  res.json({
    success: true,
    data: resources,
    summary,
  });
});

const createResource = asyncHandler(async (req, res) => {
  const {
    name,
    category,
    zone,
    address,
    unit,
    capacityTotal,
    capacityUsed = 0,
    contactPhone,
    notes,
    offline = false,
  } = req.body || {};

  const parsedTotal = Number(capacityTotal);
  const parsedUsed = Number(capacityUsed);

  if (!Number.isInteger(parsedTotal) || parsedTotal < 1) {
    throw new AppError('capacityTotal must be a positive whole number', 400);
  }
  if (!Number.isInteger(parsedUsed) || parsedUsed < 0) {
    throw new AppError('capacityUsed must be a non-negative whole number', 400);
  }
  if (parsedUsed > parsedTotal) {
    throw new AppError('Used capacity cannot exceed total capacity', 400);
  }

  const resource = await ReliefResource.create({
    name,
    category,
    zone,
    address,
    unit: unit || 'units',
    capacityTotal: parsedTotal,
    capacityUsed: parsedUsed,
    status: offline ? 'Offline' : undefined,
    contactPhone,
    notes,
    createdBy: req.user._id,
  });

  res.status(201).json({
    success: true,
    data: resource,
  });
});

const updateResource = asyncHandler(async (req, res) => {
  const resource = await ReliefResource.findById(req.params.id);
  if (!resource) {
    throw new AppError('Relief resource hub not found', 404);
  }

  const {
    name,
    category,
    zone,
    address,
    unit,
    capacityTotal,
    capacityUsed,
    contactPhone,
    notes,
    offline,
  } = req.body || {};

  if (name !== undefined) resource.name = name;
  if (category !== undefined) resource.category = category;
  if (zone !== undefined) resource.zone = zone;
  if (address !== undefined) resource.address = address;
  if (unit !== undefined) resource.unit = unit;
  if (contactPhone !== undefined) resource.contactPhone = contactPhone;
  if (notes !== undefined) resource.notes = notes;

  if (capacityTotal !== undefined) {
    const parsedTotal = Number(capacityTotal);
    if (!Number.isInteger(parsedTotal) || parsedTotal < 1) {
      throw new AppError('capacityTotal must be a positive whole number', 400);
    }
    resource.capacityTotal = parsedTotal;
  }

  if (capacityUsed !== undefined) {
    const parsedUsed = Number(capacityUsed);
    if (!Number.isInteger(parsedUsed) || parsedUsed < 0) {
      throw new AppError('capacityUsed must be a non-negative whole number', 400);
    }
    resource.capacityUsed = parsedUsed;
  }

  if (resource.capacityUsed > resource.capacityTotal) {
    throw new AppError(
      `Total capacity (${resource.capacityTotal}) cannot be less than currently allocated units (${resource.capacityUsed})`,
      400
    );
  }

  if (typeof offline === 'boolean') {
    resource.status = offline
      ? 'Offline'
      : computeResourceStatus(resource.capacityTotal, resource.capacityUsed, 'Available');
  } else {
    resource.status = computeResourceStatus(
      resource.capacityTotal,
      resource.capacityUsed,
      resource.status
    );
  }

  await resource.save();

  res.json({
    success: true,
    data: resource,
  });
});

const deleteResource = asyncHandler(async (req, res) => {
  const resource = await ReliefResource.findById(req.params.id);
  if (!resource) {
    throw new AppError('Relief resource hub not found', 404);
  }

  const activeAllocationsCount = await Incident.countDocuments({
    status: { $ne: 'Resolved' },
    allocations: {
      $elemMatch: {
        resource: resource._id,
        released: false,
      },
    },
  });

  if (activeAllocationsCount > 0) {
    throw new AppError(
      'Cannot delete a resource hub with active unreleased allocations on open incidents',
      409
    );
  }

  await resource.deleteOne();

  res.json({
    success: true,
    message: 'Relief resource hub removed',
  });
});

module.exports = {
  listResources,
  createResource,
  updateResource,
  deleteResource,
};
