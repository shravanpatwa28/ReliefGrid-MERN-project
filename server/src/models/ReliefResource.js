const mongoose = require('mongoose');
const {
  RESOURCE_CATEGORIES,
  RESOURCE_STATUSES,
  computeResourceStatus,
} = require('../utils/resourceStatus');

const reliefResourceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Resource hub name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [120, 'Name cannot exceed 120 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: RESOURCE_CATEGORIES,
        message: 'Invalid resource category',
      },
    },
    zone: {
      type: String,
      required: [true, 'Operational zone is required'],
      trim: true,
      maxlength: [80, 'Zone cannot exceed 80 characters'],
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
      maxlength: [200, 'Address cannot exceed 200 characters'],
    },
    unit: {
      type: String,
      required: [true, 'Measurement unit is required'],
      trim: true,
      maxlength: [30, 'Unit cannot exceed 30 characters'],
      default: 'units',
    },
    capacityTotal: {
      type: Number,
      required: [true, 'Total capacity is required'],
      min: [1, 'Total capacity must be at least 1'],
    },
    capacityUsed: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Used capacity cannot be negative'],
      validate: {
        validator(value) {
          return value <= this.capacityTotal;
        },
        message: 'Used capacity cannot exceed total capacity',
      },
    },
    status: {
      type: String,
      enum: RESOURCE_STATUSES,
      default: 'Available',
    },
    contactPhone: {
      type: String,
      trim: true,
      maxlength: [30, 'Contact phone cannot exceed 30 characters'],
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [400, 'Notes cannot exceed 400 characters'],
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

reliefResourceSchema.virtual('capacityAvailable').get(function getCapacityAvailable() {
  return Math.max(0, this.capacityTotal - this.capacityUsed);
});

reliefResourceSchema.pre('validate', function syncDerivedStatus(next) {
  this.status = computeResourceStatus(this.capacityTotal, this.capacityUsed, this.status);
  next();
});

reliefResourceSchema.index({ zone: 1, category: 1, status: 1 });
reliefResourceSchema.index({ name: 1 });

module.exports = mongoose.model('ReliefResource', reliefResourceSchema);
