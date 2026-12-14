const express = require('express');
const {
  listIncidents,
  getIncidentStats,
  getIncidentById,
  createIncident,
  updateIncidentStatus,
  dispatchResource,
  releaseAllocation,
} = require('../controllers/incidentController');
const { protect } = require('../middleware/auth');
const { validateObjectId } = require('../middleware/validate');

const router = express.Router();

router.get('/stats', getIncidentStats);
router.get('/', listIncidents);
router.get('/:id', validateObjectId('id'), getIncidentById);
router.post('/', createIncident);

router.patch('/:id/status', protect, validateObjectId('id'), updateIncidentStatus);
router.post('/:id/dispatch', protect, validateObjectId('id'), dispatchResource);
router.post(
  '/:id/allocations/:allocationId/release',
  protect,
  validateObjectId('id'),
  validateObjectId('allocationId'),
  releaseAllocation
);

module.exports = router;
