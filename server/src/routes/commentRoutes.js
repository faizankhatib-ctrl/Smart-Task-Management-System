import express from 'express';
import {
  getComments,
  createComment,
  deleteComment,
  getEntityActivity,
} from '../controllers/commentController.js';
import { COMMENT_ENTITY_TYPES } from '../models/Comment.js';
import { protect } from '../middleware/authMiddleware.js';
import {
  validateBody,
  validateObjectId,
} from '../middleware/validateMiddleware.js';

const router = express.Router();

const createCommentValidation = validateBody({
  entityType: {
    label: 'Entity type',
    required: true,
    enum: COMMENT_ENTITY_TYPES,
  },
  entityId: {
    label: 'Entity ID',
    required: true,
    type: 'string',
  },
  content: {
    label: 'Comment',
    required: true,
    type: 'string',
    minLength: 1,
    maxLength: 2000,
  },
});

router.use(protect);

router.get('/activity', getEntityActivity);
router.route('/').get(getComments).post(createCommentValidation, createComment);
router.delete('/:id', validateObjectId('id'), deleteComment);

export default router;
