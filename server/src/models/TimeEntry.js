import mongoose from 'mongoose';

const timeEntrySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
      index: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [300, 'Description must be at most 300 characters'],
      default: '',
    },
    startTime: {
      type: Date,
      required: true,
    },
    endTime: {
      type: Date,
      default: null,
    },
    durationMinutes: {
      type: Number,
      min: [0, 'Duration cannot be negative'],
      default: 0,
    },
    isRunning: {
      type: Boolean,
      default: false,
      index: true,
    },
    billable: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

timeEntrySchema.index({ user: 1, isRunning: 1 });
timeEntrySchema.index({ user: 1, startTime: -1 });

const TimeEntry = mongoose.model('TimeEntry', timeEntrySchema);

export default TimeEntry;
