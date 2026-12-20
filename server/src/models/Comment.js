import mongoose from 'mongoose';

const COMMENT_ENTITY_TYPES = ['task', 'project'];

const commentAttachmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250000,
    },
    type: {
      type: String,
      trim: true,
      default: 'link',
    },
  },
  { _id: true }
);

const commentSchema = new mongoose.Schema(
  {
    entityType: {
      type: String,
      enum: COMMENT_ENTITY_TYPES,
      required: true,
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    content: {
      type: String,
      required: [true, 'Comment content is required'],
      trim: true,
      minlength: [1, 'Comment cannot be empty'],
      maxlength: [2000, 'Comment must be at most 2000 characters'],
    },
    mentions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    attachments: {
      type: [commentAttachmentSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

commentSchema.index({ entityType: 1, entityId: 1, createdAt: 1 });

const Comment = mongoose.model('Comment', commentSchema);

export { COMMENT_ENTITY_TYPES };
export default Comment;
