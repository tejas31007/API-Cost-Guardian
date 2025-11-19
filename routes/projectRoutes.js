const express = require('express');
const router = express.Router();
const { createProject, getProjects, getProjectLogs } = require('../controllers/projectController');
const { protect } = require('../middleware/authMiddleware');

router.route('/').post(protect, createProject).get(protect, getProjects);
router.route('/:id/logs').get(protect, getProjectLogs);

module.exports = router;