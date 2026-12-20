import mongoose from 'mongoose';
import { USER_ROLES } from './User.js';

const workspaceMemberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: 'Member',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const workspaceInviteSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: 'Member',
    },
    token: {
      type: String,
      required: true,
    },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { _id: true }
);

const workspaceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Workspace name is required'],
      trim: true,
      minlength: [2, 'Workspace name must be at least 2 characters'],
      maxlength: [80, 'Workspace name must be at most 80 characters'],
      default: 'TaskFlow Workspace',
    },
    description: {
      type: String,
      trim: true,
      maxlength: [300, 'Description must be at most 300 characters'],
      default: '',
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    members: {
      type: [workspaceMemberSchema],
      default: [],
    },
    invites: {
      type: [workspaceInviteSchema],
      default: [],
    },
    settings: {
      defaultPriority: {
        type: String,
        enum: ['Low', 'Medium', 'High'],
        default: 'Medium',
      },
      allowMemberInvites: {
        type: Boolean,
        default: false,
      },
      workingDaysPerWeek: {
        type: Number,
        min: 1,
        max: 7,
        default: 5,
      },
    },
  },
  {
    timestamps: true,
  }
);

workspaceSchema.index({ 'members.user': 1 });
workspaceSchema.index({ 'invites.email': 1 });

/**
 * Ensures every user has at least one accessible workspace (auto-creating a default one if needed).
 */
workspaceSchema.statics.ensureForUser = async function ensureForUser(user) {
  let workspace = await this.findOne({
    $or: [{ owner: user._id }, { 'members.user': user._id }],
  });

  if (!workspace) {
    const firstName = user.name?.trim().split(/\s+/)[0] || 'My';
    workspace = await this.create({
      name: `${firstName}'s Workspace`,
      description: 'Primary team & project workspace',
      owner: user._id,
      members: [
        {
          user: user._id,
          role: user.role || 'Admin',
          joinedAt: new Date(),
        },
      ],
    });
  }

  return workspace;
};

const Workspace = mongoose.model('Workspace', workspaceSchema);

export default Workspace;
