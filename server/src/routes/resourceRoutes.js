const express = require('express');
const {
  listResources,
  createResource,
  updateResource,
  deleteResource,
} = require('../controllers/resourceController');
const { protect } = require('../middleware/auth');
const { validateObjectId } = require('../middleware/validate');

const router = express.Router();

router.get('/', listResources);
router.post('/', protect, createResource);
router.patch('/:id', protect, validateObjectId('id'), updateResource);
router.delete('/:id', protect, validateObjectId('id'), deleteResource);

module.exports = router;
