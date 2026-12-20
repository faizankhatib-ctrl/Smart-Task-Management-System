import mongoose from 'mongoose';
import bcrypt from 'bcrypt';

const USER_ROLES = ['Admin', 'Manager', 'Member'];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [60, 'Name must be at most 60 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        'Please provide a valid email address',
      ],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    avatar: {
      type: String,
      default: '',
    },
    role: {
      type: String,
      enum: {
        values: USER_ROLES,
        message: 'Role must be Admin, Manager, or Member',
      },
      default: 'Admin',
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    verificationCode: {
      type: String,
      select: false,
      default: null,
    },
    verificationCodeExpire: {
      type: Date,
      select: false,
      default: null,
    },
    preferences: {
      emailNotifications: {
        type: Boolean,
        default: true,
      },
      deadlineReminders: {
        type: Boolean,
        default: true,
      },
      assignmentAlerts: {
        type: Boolean,
        default: true,
      },
    },
    resetCode: {
      type: String,
      select: false,
      default: null,
    },
    resetCodeExpire: {
      type: Date,
      select: false,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Hash password before saving only when the password field is new or modified
userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) {
    return next();
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  return next();
});

// Compare candidate password against the stored bcrypt hash
userSchema.methods.matchPassword = async function matchPassword(
  enteredPassword
) {
  return bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model('User', userSchema);

export { USER_ROLES };
export default User;
