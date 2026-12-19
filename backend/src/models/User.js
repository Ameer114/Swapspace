import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { VALID_DEADLINE_KEYS } from '../utils/deadline.js';

const deadlinePreferenceSchema = new mongoose.Schema(
  {
    preset: {
      type: String,
      enum: VALID_DEADLINE_KEYS,
      default: 'NO_LIMIT',
    },
    durationMinutes: {
      type: Number,
      default: null,
    },
    customValue: {
      type: Number,
      default: null,
    },
    customUnit: {
      type: String,
      enum: ['MINUTES', 'HOURS', 'DAYS', null],
      default: null,
    },
    label: {
      type: String,
      default: 'No limit',
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    avatar: {
      url: { type: String, default: '' },
      publicId: { type: String, default: '' },
    },
    bio: {
      type: String,
      default: '',
      maxlength: [500, 'Bio cannot exceed 500 characters'],
    },
    location: {
      type: String,
      default: '',
      trim: true,
      maxlength: [100, 'Location cannot exceed 100 characters'],
    },
    defaultResponseDeadline: {
      type: deadlinePreferenceSchema,
      default: () => ({
        preset: 'NO_LIMIT',
        durationMinutes: null,
        customValue: null,
        customUnit: null,
        label: 'No limit',
      }),
    },
    completedSwapsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toPublicJSON = function () {
  return {
    _id: this._id,
    name: this.name,
    email: this.email,
    avatar: this.avatar,
    bio: this.bio,
    location: this.location,
    defaultResponseDeadline: this.defaultResponseDeadline,
    completedSwapsCount: this.completedSwapsCount,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const User = mongoose.model('User', userSchema);
export default User;
