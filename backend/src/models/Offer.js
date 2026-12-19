import mongoose from 'mongoose';
import { VALID_DEADLINE_KEYS } from '../utils/deadline.js';

export const OFFER_STATUSES = [
  'PENDING',
  'ACCEPTED',
  'REJECTED',
  'COUNTERED',
  'TIMED_OUT',
  'CANCELLED',
];

export const OFFER_TYPES = ['PRODUCT_ONLY', 'PRODUCT_PLUS_CASH', 'CASH_ONLY'];
export const CASH_DIRECTIONS = ['NONE', 'INITIATOR_TO_RECIPIENT', 'RECIPIENT_TO_INITIATOR'];

const offerDeadlineConfigSchema = new mongoose.Schema(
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

const offerSchema = new mongoose.Schema(
  {
    exchange: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exchange',
      required: true,
      index: true,
    },
    version: {
      type: Number,
      required: true,
      min: 1,
    },
    proposedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    respondingUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    requestedProduct: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    offeredProduct: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
    },
    offerType: {
      type: String,
      enum: OFFER_TYPES,
      required: true,
    },
    cashAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    cashDirection: {
      type: String,
      enum: CASH_DIRECTIONS,
      default: 'NONE',
    },
    note: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Offer note cannot exceed 1000 characters'],
    },
    deadlineConfig: {
      type: offerDeadlineConfigSchema,
      default: () => ({
        preset: 'NO_LIMIT',
        durationMinutes: null,
        customValue: null,
        customUnit: null,
        label: 'No limit',
      }),
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: OFFER_STATUSES,
      default: 'PENDING',
    },
    respondedAt: {
      type: Date,
      default: null,
    },
    respondedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    timedOutAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

offerSchema.index({ status: 1, expiresAt: 1 });
offerSchema.index({ exchange: 1, version: 1 }, { unique: true });

const Offer = mongoose.model('Offer', offerSchema);
export default Offer;
