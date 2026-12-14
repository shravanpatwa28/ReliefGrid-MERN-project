const mongoose = require('mongoose');
const {
  INCIDENT_STATUSES,
  INCIDENT_SEVERITIES,
  DISASTER_TYPES,
} = require('../utils/incidentTransitions');

const allocationSchema = new mongoose.Schema(
  {
    resource: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ReliefResource',
      required: true,
    },
    resourceName: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    unit: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Allocation quantity must be at least 1'],
    },
    allocatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    allocatedAt: {
      type: Date,
      default: Date.now,
    },
    released: {
      type: Boolean,
      default: false,
    },
    releasedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: true }
);

const timelineEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      required: true,
    },
    note: {
      type: String,
      required: true,
      trim: true,
      maxlength: [400, 'Timeline note cannot exceed 400 characters'],
    },
    actorName: {
      type: String,
      required: true,
      trim: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [4, 'Title must be at least 4 characters'],
      maxlength: [140, 'Title cannot exceed 140 characters'],
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [1500, 'Description cannot exceed 1500 characters'],
    },
    disasterType: {
      type: String,
      required: [true, 'Disaster type is required'],
      enum: {
        values: DISASTER_TYPES,
        message: 'Invalid disaster type',
      },
    },
    severity: {
      type: String,
      required: [true, 'Severity is required'],
      enum: {
        values: INCIDENT_SEVERITIES,
        message: 'Invalid severity level',
      },
      default: 'High',
    },
    status: {
      type: String,
      required: true,
      enum: INCIDENT_STATUSES,
      default: 'Reported',
    },
    location: {
      zone: {
        type: String,
        required: [true, 'Zone is required'],
        trim: true,
        maxlength: [80, 'Zone cannot exceed 80 characters'],
      },
      address: {
        type: String,
        required: [true, 'Location address is required'],
        trim: true,
        maxlength: [220, 'Address cannot exceed 220 characters'],
      },
      coordinates: {
        lat: {
          type: Number,
          min: [-90, 'Latitude must be between -90 and 90'],
          max: [90, 'Latitude must be between -90 and 90'],
          default: null,
        },
        lng: {
          type: Number,
          min: [-180, 'Longitude must be between -180 and 180'],
          max: [180, 'Longitude must be between -180 and 180'],
          default: null,
        },
      },
    },
    affectedCount: {
      type: Number,
      required: [true, 'Estimated affected count is required'],
      min: [1, 'Affected count must be at least 1'],
      max: [1000000, 'Affected count exceeds supported maximum'],
      default: 1,
    },
    reporter: {
      name: {
        type: String,
        required: [true, 'Reporter name is required'],
        trim: true,
        maxlength: [80, 'Reporter name cannot exceed 80 characters'],
      },
      contact: {
        type: String,
        required: [true, 'Reporter contact is required'],
        trim: true,
        maxlength: [60, 'Reporter contact cannot exceed 60 characters'],
      },
    },
    allocations: [allocationSchema],
    timeline: [timelineEntrySchema],
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ 'location.zone': 1, disasterType: 1 });

module.exports = mongoose.model('Incident', incidentSchema);
