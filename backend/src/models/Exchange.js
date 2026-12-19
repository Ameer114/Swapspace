import mongoose from 'mongoose';

export const EXCHANGE_STATUSES = [
  'PENDING',
  'ACCEPTED',
  'REJECTED',
  'TIMED_OUT',
  'COMPLETED',
  'CANCELLED',
];

const exchangeSchema = new mongoose.Schema(
  {
    initiator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    targetProduct: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    offeredProduct: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
      index: true,
    },
    currentOffer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Offer',
      default: null,
    },
    offerCount: {
      type: Number,
      default: 1,
      min: 1,
    },
    status: {
      type: String,
      enum: EXCHANGE_STATUSES,
      default: 'PENDING',
      index: true,
    },
    initiatorConfirmed: {
      type: Boolean,
      default: false,
    },
    recipientConfirmed: {
      type: Boolean,
      default: false,
    },
    initiatorConfirmedAt: {
      type: Date,
      default: null,
    },
    recipientConfirmedAt: {
      type: Date,
      default: null,
    },
    acceptedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    cancellationReason: {
      type: String,
      default: '',
      maxlength: 500,
    },
    lastActivityAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

exchangeSchema.index({ initiator: 1, status: 1, lastActivityAt: -1 });
exchangeSchema.index({ recipient: 1, status: 1, lastActivityAt: -1 });

const Exchange = mongoose.model('Exchange', exchangeSchema);
export default Exchange;
