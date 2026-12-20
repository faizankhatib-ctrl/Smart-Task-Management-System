import mongoose from 'mongoose';

const PROJECT_STATUSES = ['Planning', 'Active', 'On Hold', 'Completed'];
const PROJECT_PRIORITIES = ['Low', 'Medium', 'High'];

const DEFAULT_PROJECT_COLUMNS = [
  { key: 'Pending', title: 'Pending', order: 0 },
  { key: 'In Progress', title: 'In Progress', order: 1 },
  { key: 'Completed', title: 'Completed', order: 2 },
];

const columnSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    title: {
      type: String,
      required: [true, 'Column title is required'],
      trim: true,
      maxlength: [40, 'Column title must be at most 40 characters'],
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  { _id: true }
);

const milestoneSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Milestone title is required'],
      trim: true,
      maxlength: [120, 'Milestone title must be at most 120 characters'],
    },
    dueDate: {
      type: Date,
      default: null,
    },
    completed: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true }
);

const documentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Document title is required'],
      trim: true,
      maxlength: [120, 'Document title must be at most 120 characters'],
    },
    url: {
      type: String,
      required: [true, 'Document URL is required'],
      trim: true,
      maxlength: [500, 'Document URL must be at most 500 characters'],
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      minlength: [2, 'Project name must be at least 2 characters'],
      maxlength: [80, 'Project name must be at most 80 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description must be at most 1000 characters'],
      default: '',
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Project owner is required'],
      index: true,
    },
    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    status: {
      type: String,
      enum: {
        values: PROJECT_STATUSES,
        message: 'Status must be Planning, Active, On Hold, or Completed',
      },
      default: 'Active',
    },
    priority: {
      type: String,
      enum: {
        values: PROJECT_PRIORITIES,
        message: 'Priority must be Low, Medium, or High',
      },
      default: 'Medium',
    },
    startDate: {
      type: Date,
      default: null,
    },
    endDate: {
      type: Date,
      default: null,
    },
    color: {
      type: String,
      trim: true,
      default: '#00E5A3',
    },
    columns: {
      type: [columnSchema],
      default: () => DEFAULT_PROJECT_COLUMNS.map((c) => ({ ...c })),
    },
    milestones: {
      type: [milestoneSchema],
      default: [],
    },
    documents: {
      type: [documentSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

projectSchema.index({ owner: 1, status: 1 });
projectSchema.index({ members: 1 });

const Project = mongoose.model('Project', projectSchema);

export { PROJECT_STATUSES, PROJECT_PRIORITIES, DEFAULT_PROJECT_COLUMNS };
export default Project;
