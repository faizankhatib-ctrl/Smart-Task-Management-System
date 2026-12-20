import express from 'express';
import {
  getProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
  addProjectColumn,
  updateProjectColumn,
  deleteProjectColumn,
  addMilestone,
  toggleMilestone,
  deleteMilestone,
  addDocument,
  deleteDocument,
} from '../controllers/projectController.js';
import { PROJECT_PRIORITIES, PROJECT_STATUSES } from '../models/Project.js';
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
  status: {
    label: 'Status',
    required: false,
    enum: PROJECT_STATUSES,
  },
  priority: {
    label: 'Priority',
    required: false,
    enum: PROJECT_PRIORITIES,
  },
  startDate: {
    label: 'Start date',
    required: false,
    type: 'date',
  },
  endDate: {
    label: 'End date',
    required: false,
    type: 'date',
  },
  color: {
    label: 'Color',
    required: false,
    type: 'string',
    maxLength: 20,
  },
};

const createProjectValidation = validateBody({
  name: {
    label: 'Project name',
    required: true,
    type: 'string',
    minLength: 2,
    maxLength: 80,
  },
  ...sharedOptionalFields,
});

const updateProjectValidation = validateBody({
  name: {
    label: 'Project name',
    required: false,
    type: 'string',
    minLength: 2,
    maxLength: 80,
  },
  ...sharedOptionalFields,
});

const columnValidation = validateBody({
  title: {
    label: 'Column title',
    required: true,
    type: 'string',
    minLength: 1,
    maxLength: 40,
  },
});

const milestoneValidation = validateBody({
  title: {
    label: 'Milestone title',
    required: true,
    type: 'string',
    minLength: 1,
    maxLength: 120,
  },
  dueDate: {
    label: 'Due date',
    required: false,
    type: 'date',
  },
});

const documentValidation = validateBody({
  title: {
    label: 'Document title',
    required: true,
    type: 'string',
    minLength: 1,
    maxLength: 120,
  },
  url: {
    label: 'Document URL',
    required: true,
    type: 'string',
    maxLength: 500,
  },
});

router.use(protect);

router.route('/').get(getProjects).post(createProjectValidation, createProject);

router
  .route('/:id')
  .all(validateObjectId('id'))
  .get(getProjectById)
  .put(updateProjectValidation, updateProject)
  .delete(deleteProject);

router.post(
  '/:id/columns',
  validateObjectId('id'),
  columnValidation,
  addProjectColumn
);
router
  .route('/:id/columns/:columnId')
  .all(validateObjectId('id'), validateObjectId('columnId'))
  .put(columnValidation, updateProjectColumn)
  .delete(deleteProjectColumn);

router.post(
  '/:id/milestones',
  validateObjectId('id'),
  milestoneValidation,
  addMilestone
);
router
  .route('/:id/milestones/:milestoneId')
  .all(validateObjectId('id'), validateObjectId('milestoneId'))
  .patch(toggleMilestone)
  .delete(deleteMilestone);

router.post(
  '/:id/documents',
  validateObjectId('id'),
  documentValidation,
  addDocument
);
router.delete(
  '/:id/documents/:docId',
  validateObjectId('id'),
  validateObjectId('docId'),
  deleteDocument
);

export default router;
