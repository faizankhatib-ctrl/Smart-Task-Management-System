import express from 'express';
import {
  getDashboardStats,
  getAnalyticsOverview,
} from '../controllers/analyticsController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/dashboard', getDashboardStats);
router.get('/overview', getAnalyticsOverview);

export default router;
