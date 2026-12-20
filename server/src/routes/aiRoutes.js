import express from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  getStatus,
  nlToTask,
  planProject,
  analyzeWorkspace,
} from '../controllers/aiController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';

const router = express.Router();

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: 'AI rate limit reached. Please wait a few minutes before retrying.',
    });
  },
});

const nlValidation = validateBody({
  text: {
    label: 'Prompt',
    required: true,
    type: 'string',
    minLength: 3,
    maxLength: 600,
  },
});

const planValidation = validateBody({
  goal: {
    label: 'Project goal',
    required: true,
    type: 'string',
    minLength: 5,
    maxLength: 1000,
  },
  timeframeWeeks: {
    label: 'Timeframe (weeks)',
    required: false,
    type: 'number',
    min: 1,
    max: 52,
  },
});

router.use(protect);

router.get('/status', getStatus);
router.post('/nl-to-task', aiLimiter, nlValidation, nlToTask);
router.post('/plan-project', aiLimiter, planValidation, planProject);
router.post('/analyze-workspace', aiLimiter, analyzeWorkspace);

export default router;
