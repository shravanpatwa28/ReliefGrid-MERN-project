const mongoose = require('mongoose');
const AppError = require('../utils/appError');

function validateObjectId(paramName = 'id') {
  return (req, _res, next) => {
    const value = req.params[paramName];
    if (!mongoose.isValidObjectId(value)) {
      return next(new AppError(`Invalid ${paramName} identifier format`, 400));
    }
    return next();
  };
}

function parsePositiveInteger(value, fieldName) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new AppError(`${fieldName} must be a positive whole number`, 400);
  }
  return parsed;
}

module.exports = {
  validateObjectId,
  parsePositiveInteger,
};
