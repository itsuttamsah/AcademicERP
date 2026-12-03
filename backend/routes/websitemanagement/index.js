// backend/routes/websitemanagement/index.js
// Main router aggregator for Website Management backend
const express = require('express');
const router = express.Router();

const engagementRouter = require('./engagement');
const mediaRouter = require('./media');
const coreInfoRouter = require('./coreInfo');
const achievementsRouter = require('./achievements');
const academicRouter = require('./academic');
const setupRouter = require('./setup');
const pagesRouter = require('./pages');
const { requireRole } = require('../../middleware/authorize');

// Restrict website management modifications strictly to administrators
router.use((req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    return requireRole('admin')(req, res, next);
  }
  return requireRole('admin', 'coordinator', 'teacher', 'accountant')(req, res, next);
});

// Mount sub-routers
router.use('/', engagementRouter);
router.use('/', mediaRouter);
router.use('/media', mediaRouter);
router.use('/', coreInfoRouter);
router.use('/', achievementsRouter);
router.use('/', academicRouter);
router.use('/', setupRouter);
router.use('/pages', pagesRouter);

module.exports = router;
