import express from 'express';
import {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  toggleSubtask,
  deleteTask,
} from '../controllers/taskController.js';
import { TASK_PRIORITIES, TASK_STATUSES } from '../models/Task.js';
import { protect } from '../middleware/authMiddleware.js';
import {
  validateBody,
  validateObjectId,
} from '../middleware/validateMiddleware.js';

const router = express.Router();

const sharedOptionalFields = {
  description: {
    label: 'Description',
    required: false,
    type: 'string',
    maxLength: 1000,
  },
  priority: {
    label: 'Priority',
    required: false,
    enum: TASK_PRIORITIES,
  },
  status: {
    label: 'Status',
    required: false,
    enum: TASK_STATUSES,
  },
  dueDate: {
    label: 'Due date',
    required: false,
    type: 'date',
  },
  category: {
    label: 'Category',
    required: false,
    type: 'string',
    maxLength: 40,
  },
  estimatedHours: {
    label: 'Estimated hours',
    required: false,
    type: 'number',
    min: 0,
    max: 1000,
  },
  actualHours: {
    label: 'Actual hours',
    required: false,
    type: 'number',
    min: 0,
    max: 1000,
  },
  columnId: {
    label: 'Column ID',
    required: false,
    type: 'string',
    maxLength: 40,
  },
  order: {
    label: 'Order',
    required: false,
    type: 'number',
    min: 0,
  },
};

const createTaskValidation = validateBody({
  title: {
    label: 'Title',
    required: true,
    type: 'string',
    minLength: 2,
    maxLength: 120,
  },
  ...sharedOptionalFields,
});

const updateTaskValidation = validateBody({
  title: {
    label: 'Title',
    required: false,
    type: 'string',
    minLength: 2,
    maxLength: 120,
  },
  ...sharedOptionalFields,
});

router.use(protect);

router.route('/').get(getTasks).post(createTaskValidation, createTask);

router
  .route('/:id')
  .all(validateObjectId('id'))
  .get(getTaskById)
  .put(updateTaskValidation, updateTask)
  .delete(deleteTask);

router.patch(
  '/:id/subtasks/:subtaskId',
  validateObjectId('id'),
  validateObjectId('subtaskId'),
  toggleSubtask
);

export default router;
