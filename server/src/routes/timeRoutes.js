import express from 'express';
import {
  startTimer,
  stopTimer,
  logManualTime,
  getActiveTimer,
  getTimeEntries,
  deleteTimeEntry,
} from '../controllers/timeController.js';
import { protect } from '../middleware/authMiddleware.js';
import {
  validateBody,
  validateObjectId,
} from '../middleware/validateMiddleware.js';

const router = express.Router();

const manualLogValidation = validateBody({
  durationMinutes: {
    label: 'Duration (minutes)',
    required: true,
    type: 'number',
    min: 1,
    max: 1440,
  },
  description: {
    label: 'Description',
    required: false,
    type: 'string',
    maxLength: 300,
  },
});

router.use(protect);

router.get('/', getTimeEntries);
router.get('/active', getActiveTimer);
router.post('/start', startTimer);
router.post('/stop', stopTimer);
router.post('/manual', manualLogValidation, logManualTime);
router.delete('/:id', validateObjectId('id'), deleteTimeEntry);

export default router;
