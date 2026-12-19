import express from 'express';
import Exchange from '../models/Exchange.js';
import Offer from '../models/Offer.js';
import Message from '../models/Message.js';
import { protect } from '../middleware/auth.js';
import { ApiError, asyncHandler } from '../utils/apiError.js';
import {
  acceptOffer,
  cancelExchange,
  confirmExchangeCompletion,
  createCounterOffer,
  createExchangeProposal,
  expireOfferIfPastDeadline,
  getPopulatedExchange,
  rejectOffer,
} from '../services/exchangeService.js';
import { createNotification } from '../services/notificationService.js';
import { emitToExchange, emitToUser } from '../services/socketService.js';

const router = express.Router();

router.use(protect);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { role = 'all', status = 'all' } = req.query;
    const userId = req.user._id;

    const query = {};
    if (role === 'incoming') {
      query.recipient = userId;
    } else if (role === 'outgoing') {
      query.initiator = userId;
    } else {
      query.$or = [{ initiator: userId }, { recipient: userId }];
    }

    if (status === 'active') {
      query.status = { $in: ['PENDING', 'ACCEPTED'] };
    } else if (status === 'history') {
      query.status = { $in: ['COMPLETED', 'REJECTED', 'TIMED_OUT', 'CANCELLED'] };
    } else if (status && status !== 'all') {
      query.status = status;
    }

    // Lazily process any expired pending offers for this user's exchanges before listing
    const userExchanges = await Exchange.find(query).select('_id currentOffer status');
    const pendingCurrentOfferIds = userExchanges
      .filter((e) => e.status === 'PENDING' && e.currentOffer)
      .map((e) => e.currentOffer);

    if (pendingCurrentOfferIds.length > 0) {
      const possiblyExpired = await Offer.find({
        _id: { $in: pendingCurrentOfferIds },
        status: 'PENDING',
        expiresAt: { $ne: null, $lte: new Date() },
      });
      for (const offerDoc of possiblyExpired) {
        await expireOfferIfPastDeadline(offerDoc);
      }
    }

    const exchanges = await Exchange.find(query)
      .sort({ lastActivityAt: -1 })
      .populate('initiator', 'name avatar location completedSwapsCount')
      .populate('recipient', 'name avatar location completedSwapsCount')
      .populate('targetProduct', 'title images estimatedValue condition category status')
      .populate('offeredProduct', 'title images estimatedValue condition category status')
      .populate({
        path: 'currentOffer',
        populate: [
          { path: 'proposedBy', select: 'name avatar' },
          { path: 'respondingUser', select: 'name avatar' },
          { path: 'offeredProduct', select: 'title images estimatedValue condition status' },
        ],
      });

    res.json({
      success: true,
      exchanges,
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { targetProductId, offeredProductId, cashAmount, note, deadline } = req.body;

    if (!targetProductId) {
      throw new ApiError(400, 'targetProductId is required.', 'MISSING_TARGET_PRODUCT');
    }

    const result = await createExchangeProposal({
      initiatorUser: req.user,
      targetProductId,
      offeredProductId: offeredProductId || null,
      cashAmount: cashAmount || 0,
      note: note || '',
      deadline: deadline || null,
    });

    res.status(201).json({
      success: true,
      ...result,
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const exchangeCheck = await Exchange.findById(req.params.id).select(
      'initiator recipient currentOffer status'
    );
    if (!exchangeCheck) {
      throw new ApiError(404, 'Exchange not found.', 'EXCHANGE_NOT_FOUND');
    }

    const isParticipant =
      String(exchangeCheck.initiator) === String(req.user._id) ||
      String(exchangeCheck.recipient) === String(req.user._id);

    if (!isParticipant) {
      throw new ApiError(403, 'You are not authorized to view this exchange.', 'FORBIDDEN');
    }

    if (exchangeCheck.status === 'PENDING' && exchangeCheck.currentOffer) {
      const currentOffer = await Offer.findById(exchangeCheck.currentOffer);
      if (currentOffer) {
        await expireOfferIfPastDeadline(currentOffer);
      }
    }

    const result = await getPopulatedExchange(req.params.id);
    res.json({
      success: true,
      ...result,
    });
  })
);

router.post(
  '/:id/accept',
  asyncHandler(async (req, res) => {
    const result = await acceptOffer({
      exchangeId: req.params.id,
      user: req.user,
    });
    res.json({ success: true, ...result });
  })
);

router.post(
  '/:id/reject',
  asyncHandler(async (req, res) => {
    const result = await rejectOffer({
      exchangeId: req.params.id,
      user: req.user,
      reason: req.body?.reason || '',
    });
    res.json({ success: true, ...result });
  })
);

router.post(
  '/:id/counter',
  asyncHandler(async (req, res) => {
    const { offeredProductId, cashAmount, cashDirection, note, deadline } = req.body;
    const result = await createCounterOffer({
      exchangeId: req.params.id,
      user: req.user,
      offeredProductId: offeredProductId || null,
      cashAmount: cashAmount || 0,
      cashDirection: cashDirection || 'INITIATOR_TO_RECIPIENT',
      note: note || '',
      deadline: deadline || null,
    });
    res.status(201).json({ success: true, ...result });
  })
);

router.post(
  '/:id/confirm',
  asyncHandler(async (req, res) => {
    const result = await confirmExchangeCompletion({
      exchangeId: req.params.id,
      user: req.user,
    });
    res.json({ success: true, ...result });
  })
);

router.post(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const result = await cancelExchange({
      exchangeId: req.params.id,
      user: req.user,
      reason: req.body?.reason || '',
    });
    res.json({ success: true, ...result });
  })
);

router.get(
  '/:id/messages',
  asyncHandler(async (req, res) => {
    const exchange = await Exchange.findById(req.params.id).select('initiator recipient');
    if (!exchange) {
      throw new ApiError(404, 'Exchange not found.', 'EXCHANGE_NOT_FOUND');
    }

    const isParticipant =
      String(exchange.initiator) === String(req.user._id) ||
      String(exchange.recipient) === String(req.user._id);

    if (!isParticipant) {
      throw new ApiError(403, 'Not authorized.', 'FORBIDDEN');
    }

    const messages = await Message.find({ exchange: exchange._id })
      .sort({ createdAt: 1 })
      .populate('sender', 'name avatar');

    res.json({ success: true, messages });
  })
);

router.post(
  '/:id/messages',
  asyncHandler(async (req, res) => {
    const { content } = req.body;
    if (!content || !String(content).trim()) {
      throw new ApiError(400, 'Message content cannot be empty.', 'EMPTY_MESSAGE');
    }

    const exchange = await Exchange.findById(req.params.id).populate('targetProduct', 'title');
    if (!exchange) {
      throw new ApiError(404, 'Exchange not found.', 'EXCHANGE_NOT_FOUND');
    }

    const isInitiator = String(exchange.initiator) === String(req.user._id);
    const isRecipient = String(exchange.recipient) === String(req.user._id);
    if (!isInitiator && !isRecipient) {
      throw new ApiError(403, 'Not authorized to message in this exchange.', 'FORBIDDEN');
    }

    const message = await Message.create({
      exchange: exchange._id,
      sender: req.user._id,
      type: 'TEXT',
      content: String(content).trim(),
      readBy: [req.user._id],
    });

    exchange.lastActivityAt = new Date();
    await exchange.save();

    const populated = await Message.findById(message._id).populate('sender', 'name avatar');

    const payload = {
      exchangeId: String(exchange._id),
      message: populated,
    };

    emitToExchange(exchange._id, 'message:new', payload);

    const otherPartyId = isInitiator ? exchange.recipient : exchange.initiator;
    emitToUser(otherPartyId, 'message:new', payload);

    await createNotification({
      recipient: otherPartyId,
      actor: req.user._id,
      type: 'NEW_MESSAGE',
      title: `New message from ${req.user.name}`,
      message: `${req.user.name} sent a message about "${exchange.targetProduct?.title || 'exchange'}": "${String(content).trim().slice(0, 80)}"`,
      exchange: exchange._id,
      product: exchange.targetProduct?._id || null,
    });

    res.status(201).json({
      success: true,
      message: populated,
    });
  })
);

export default router;
