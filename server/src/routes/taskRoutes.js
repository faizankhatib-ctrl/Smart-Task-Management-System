import express from 'express';
import {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
} from '../controllers/taskController.js';
import { TASK_PRIORITIES, TASK_STATUSES } from '../models/Task.js';
import { protect } from '../middleware/authMiddleware.js';
import {
  validateBody,
  validateObjectId,
} from '../middleware/validateMiddleware.js';

const router = express.Router();

const createTaskValidation = validateBody({
  title: {
    label: 'Title',
    required: true,
    type: 'string',
    minLength: 2,
    maxLength: 120,
  },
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
});

const updateTaskValidation = validateBody({
  title: {
    label: 'Title',
    required: false,
    type: 'string',
    minLength: 2,
    maxLength: 120,
  },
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
});

router.use(protect);

router.route('/').get(getTasks).post(createTaskValidation, createTask);

router
  .route('/:id')
  .all(validateObjectId('id'))
  .get(getTaskById)
  .put(updateTaskValidation, updateTask)
  .delete(deleteTask);

export default router;
