import Exchange from '../models/Exchange.js';
import Offer from '../models/Offer.js';
import Product from '../models/Product.js';
import Message from '../models/Message.js';
import User from '../models/User.js';
import { ApiError } from '../utils/apiError.js';
import { resolveDeadlineConfig } from '../utils/deadline.js';
import { createNotification } from './notificationService.js';
import { emitToExchange, emitToUser } from './socketService.js';

const USER_PUBLIC_FIELDS = 'name avatar location completedSwapsCount';
const PRODUCT_SUMMARY_FIELDS = 'title images estimatedValue condition category status owner location';

export const createSystemMessage = async (exchangeId, content) => {
  const msg = await Message.create({
    exchange: exchangeId,
    sender: null,
    type: 'SYSTEM',
    content,
  });
  emitToExchange(exchangeId, 'message:new', { exchangeId: String(exchangeId), message: msg });
  return msg;
};

export const getPopulatedExchange = async (exchangeId) => {
  const exchange = await Exchange.findById(exchangeId)
    .populate('initiator', USER_PUBLIC_FIELDS)
    .populate('recipient', USER_PUBLIC_FIELDS)
    .populate('cancelledBy', 'name')
    .populate('targetProduct', PRODUCT_SUMMARY_FIELDS)
    .populate('offeredProduct', PRODUCT_SUMMARY_FIELDS)
    .populate({
      path: 'currentOffer',
      populate: [
        { path: 'proposedBy', select: USER_PUBLIC_FIELDS },
        { path: 'respondingUser', select: USER_PUBLIC_FIELDS },
        { path: 'offeredProduct', select: PRODUCT_SUMMARY_FIELDS },
        { path: 'requestedProduct', select: PRODUCT_SUMMARY_FIELDS },
      ],
    });

  if (!exchange) return null;

  const [offers, messages] = await Promise.all([
    Offer.find({ exchange: exchange._id })
      .sort({ version: 1 })
      .populate('proposedBy', USER_PUBLIC_FIELDS)
      .populate('respondingUser', USER_PUBLIC_FIELDS)
      .populate('respondedBy', 'name')
      .populate('offeredProduct', PRODUCT_SUMMARY_FIELDS)
      .populate('requestedProduct', PRODUCT_SUMMARY_FIELDS),
    Message.find({ exchange: exchange._id })
      .sort({ createdAt: 1 })
      .populate('sender', 'name avatar'),
  ]);

  return {
    exchange,
    offers,
    messages,
  };
};

const emitExchangeUpdated = async (exchangeId, extraUserIds = []) => {
  const populated = await getPopulatedExchange(exchangeId);
  if (!populated) return;
  const payload = {
    exchangeId: String(exchangeId),
    exchange: populated.exchange,
    offers: populated.offers,
  };
  emitToExchange(exchangeId, 'exchange:updated', payload);
  const participantIds = new Set([
    String(populated.exchange.initiator._id),
    String(populated.exchange.recipient._id),
    ...extraUserIds.map(String),
  ]);
  for (const uid of participantIds) {
    emitToUser(uid, 'exchange:updated', payload);
  }
};

/**
 * Transitions a single expired PENDING offer to TIMED_OUT atomically.
 * Safe against concurrent calls from node-cron and user HTTP requests.
 */
export const expireOfferIfPastDeadline = async (offerDoc) => {
  if (!offerDoc || offerDoc.status !== 'PENDING' || !offerDoc.expiresAt) {
    return false;
  }

  const now = new Date();
  if (now <= new Date(offerDoc.expiresAt)) {
    return false;
  }

  const updatedOffer = await Offer.findOneAndUpdate(
    { _id: offerDoc._id, status: 'PENDING', expiresAt: { $ne: null, $lte: now } },
    { $set: { status: 'TIMED_OUT', timedOutAt: now } },
    { new: true }
  );

  if (!updatedOffer) {
    // Another worker/request already processed this offer
    return true;
  }

  const updatedExchange = await Exchange.findOneAndUpdate(
    { _id: updatedOffer.exchange, currentOffer: updatedOffer._id, status: 'PENDING' },
    { $set: { status: 'TIMED_OUT', lastActivityAt: now } },
    { new: true }
  ).populate('targetProduct', 'title');

  const productTitle = updatedExchange?.targetProduct?.title || 'the product';

  await createSystemMessage(
    updatedOffer.exchange,
    `Offer v${updatedOffer.version} timed out because the response deadline (${updatedOffer.deadlineConfig?.label || 'configured limit'}) expired without a response.`
  );

  await Promise.all([
    createNotification({
      recipient: updatedOffer.proposedBy,
      type: 'OFFER_TIMED_OUT',
      title: 'Exchange offer timed out',
      message: `Your offer (v${updatedOffer.version}) for "${productTitle}" timed out with no response.`,
      exchange: updatedOffer.exchange,
      offer: updatedOffer._id,
      product: updatedOffer.requestedProduct,
    }),
    createNotification({
      recipient: updatedOffer.respondingUser,
      type: 'OFFER_TIMED_OUT',
      title: 'Exchange request expired',
      message: `The pending offer (v${updatedOffer.version}) for "${productTitle}" timed out because the deadline passed.`,
      exchange: updatedOffer.exchange,
      offer: updatedOffer._id,
      product: updatedOffer.requestedProduct,
    }),
  ]);

  await emitExchangeUpdated(updatedOffer.exchange);
  return true;
};

export const processExpiredOffers = async () => {
  const now = new Date();
  const expiredOffers = await Offer.find({
    status: 'PENDING',
    expiresAt: { $ne: null, $lte: now },
  }).limit(100);

  let processedCount = 0;
  for (const offer of expiredOffers) {
    const didExpire = await expireOfferIfPastDeadline(offer);
    if (didExpire) processedCount += 1;
  }

  return processedCount;
};

const determineOfferTypeAndCash = ({ offeredProductId, cashAmount, cashDirection }) => {
  const numericCash = Number(cashAmount || 0);
  if (!Number.isFinite(numericCash) || numericCash < 0) {
    throw new ApiError(400, 'Cash amount must be 0 or greater.', 'INVALID_CASH_AMOUNT');
  }

  if (!offeredProductId && numericCash <= 0) {
    throw new ApiError(
      400,
      'You must select one of your listed products, enter a cash amount, or both.',
      'EMPTY_OFFER'
    );
  }

  let offerType = 'PRODUCT_ONLY';
  if (offeredProductId && numericCash > 0) {
    offerType = 'PRODUCT_PLUS_CASH';
  } else if (!offeredProductId && numericCash > 0) {
    offerType = 'CASH_ONLY';
  }

  const normalizedDirection =
    numericCash > 0
      ? cashDirection && ['INITIATOR_TO_RECIPIENT', 'RECIPIENT_TO_INITIATOR'].includes(cashDirection)
        ? cashDirection
        : 'INITIATOR_TO_RECIPIENT'
      : 'NONE';

  return {
    offerType,
    cashAmount: Math.round(numericCash * 100) / 100,
    cashDirection: normalizedDirection,
  };
};

export const createExchangeProposal = async ({
  initiatorUser,
  targetProductId,
  offeredProductId = null,
  cashAmount = 0,
  note = '',
  deadline = null,
}) => {
  const targetProduct = await Product.findById(targetProductId);
  if (!targetProduct) {
    throw new ApiError(404, 'Target product listing not found.', 'PRODUCT_NOT_FOUND');
  }

  if (String(targetProduct.owner) === String(initiatorUser._id)) {
    throw new ApiError(400, 'You cannot propose an exchange for your own listing.', 'SELF_EXCHANGE');
  }

  if (targetProduct.status !== 'AVAILABLE') {
    throw new ApiError(
      409,
      `This product is currently ${targetProduct.status.toLowerCase()} and cannot accept new proposals.`,
      'PRODUCT_UNAVAILABLE'
    );
  }

  let offeredProduct = null;
  if (offeredProductId) {
    if (String(offeredProductId) === String(targetProduct._id)) {
      throw new ApiError(400, 'Offered product cannot be the same as target product.', 'INVALID_PRODUCT');
    }
    offeredProduct = await Product.findById(offeredProductId);
    if (!offeredProduct) {
      throw new ApiError(404, 'Selected offered product was not found.', 'PRODUCT_NOT_FOUND');
    }
    if (String(offeredProduct.owner) !== String(initiatorUser._id)) {
      throw new ApiError(403, 'You can only offer products that you own.', 'FORBIDDEN');
    }
    if (offeredProduct.status !== 'AVAILABLE') {
      throw new ApiError(
        409,
        `Your product "${offeredProduct.title}" is currently ${offeredProduct.status.toLowerCase()} and cannot be offered.`,
        'PRODUCT_UNAVAILABLE'
      );
    }
  }

  const existingActive = await Exchange.findOne({
    initiator: initiatorUser._id,
    targetProduct: targetProduct._id,
    status: { $in: ['PENDING', 'ACCEPTED'] },
  });
  if (existingActive) {
    throw new ApiError(
      409,
      'You already have an active exchange for this product.',
      'DUPLICATE_ACTIVE_EXCHANGE',
      { exchangeId: existingActive._id }
    );
  }

  const { offerType, cashAmount: normalizedCash, cashDirection } = determineOfferTypeAndCash({
    offeredProductId: offeredProduct?._id || null,
    cashAmount,
    cashDirection: 'INITIATOR_TO_RECIPIENT',
  });

  const resolvedDeadline = resolveDeadlineConfig(
    deadline || initiatorUser.defaultResponseDeadline || { preset: 'NO_LIMIT' }
  );

  const exchange = await Exchange.create({
    initiator: initiatorUser._id,
    recipient: targetProduct.owner,
    targetProduct: targetProduct._id,
    offeredProduct: offeredProduct?._id || null,
    offerCount: 1,
    status: 'PENDING',
    lastActivityAt: new Date(),
  });

  const offer = await Offer.create({
    exchange: exchange._id,
    version: 1,
    proposedBy: initiatorUser._id,
    respondingUser: targetProduct.owner,
    requestedProduct: targetProduct._id,
    offeredProduct: offeredProduct?._id || null,
    offerType,
    cashAmount: normalizedCash,
    cashDirection,
    note: note?.trim() || '',
    deadlineConfig: {
      preset: resolvedDeadline.preset,
      durationMinutes: resolvedDeadline.durationMinutes,
      customValue: resolvedDeadline.customValue,
      customUnit: resolvedDeadline.customUnit,
      label: resolvedDeadline.label,
    },
    expiresAt: resolvedDeadline.expiresAt,
    status: 'PENDING',
  });

  exchange.currentOffer = offer._id;
  await exchange.save();

  const offerParts = [];
  if (offeredProduct) offerParts.push(`"${offeredProduct.title}"`);
  if (normalizedCash > 0) offerParts.push(`₹${normalizedCash.toLocaleString('en-IN')} cash`);
  const summaryText = offerParts.join(' + ');

  await createSystemMessage(
    exchange._id,
    `${initiatorUser.name} proposed an exchange (${summaryText}) for "${targetProduct.title}" with response deadline: ${resolvedDeadline.label}.`
  );

  if (note?.trim()) {
    await Message.create({
      exchange: exchange._id,
      sender: initiatorUser._id,
      type: 'TEXT',
      content: note.trim(),
      readBy: [initiatorUser._id],
    });
  }

  await createNotification({
    recipient: targetProduct.owner,
    actor: initiatorUser._id,
    type: 'OFFER_RECEIVED',
    title: 'New exchange proposal received',
    message: `${initiatorUser.name} offered ${summaryText} for your "${targetProduct.title}".`,
    exchange: exchange._id,
    offer: offer._id,
    product: targetProduct._id,
  });

  await emitExchangeUpdated(exchange._id);
  return getPopulatedExchange(exchange._id);
};

const assertExchangeParticipant = (exchange, userId) => {
  const isInitiator = String(exchange.initiator) === String(userId);
  const isRecipient = String(exchange.recipient) === String(userId);
  if (!isInitiator && !isRecipient) {
    throw new ApiError(403, 'You are not a participant in this exchange.', 'FORBIDDEN');
  }
  return { isInitiator, isRecipient };
};

export const acceptOffer = async ({ exchangeId, user }) => {
  const exchange = await Exchange.findById(exchangeId);
  if (!exchange) {
    throw new ApiError(404, 'Exchange not found.', 'EXCHANGE_NOT_FOUND');
  }

  assertExchangeParticipant(exchange, user._id);

  if (exchange.status !== 'PENDING') {
    throw new ApiError(
      409,
      `Cannot accept offer because this exchange is already ${exchange.status.toLowerCase()}.`,
      'INVALID_EXCHANGE_STATE'
    );
  }

  const offer = await Offer.findById(exchange.currentOffer);
  if (!offer || offer.status !== 'PENDING') {
    throw new ApiError(409, 'Current offer is no longer pending.', 'INVALID_OFFER_STATE');
  }

  if (String(offer.respondingUser) !== String(user._id)) {
    throw new ApiError(403, 'Only the receiving party can accept this offer.', 'FORBIDDEN');
  }

  const wasExpired = await expireOfferIfPastDeadline(offer);
  if (wasExpired) {
    throw new ApiError(
      409,
      'This offer has timed out because its response deadline has passed.',
      'OFFER_TIMED_OUT'
    );
  }

  // Deterministic sorted product reservation prevents deadlocks and guarantees mutual exclusion
  const productIdsToReserve = [offer.requestedProduct, offer.offeredProduct]
    .filter(Boolean)
    .map(String)
    .sort();

  const reservedIds = [];
  try {
    for (const pid of productIdsToReserve) {
      const reservedProduct = await Product.findOneAndUpdate(
        { _id: pid, status: 'AVAILABLE' },
        { $set: { status: 'RESERVED', reservedByExchange: exchange._id } },
        { new: true }
      );
      if (!reservedProduct) {
        throw new ApiError(
          409,
          'One or more products in this offer are already reserved or exchanged in another deal.',
          'PRODUCT_UNAVAILABLE'
        );
      }
      reservedIds.push(pid);
    }

    const now = new Date();
    const acceptedOffer = await Offer.findOneAndUpdate(
      {
        _id: offer._id,
        status: 'PENDING',
        $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
      },
      {
        $set: {
          status: 'ACCEPTED',
          respondedAt: now,
          respondedBy: user._id,
        },
      },
      { new: true }
    );

    if (!acceptedOffer) {
      throw new ApiError(
        409,
        'Offer could not be accepted because it was updated or expired concurrently.',
        'OFFER_CONFLICT'
      );
    }

    await Exchange.findByIdAndUpdate(exchange._id, {
      $set: {
        status: 'ACCEPTED',
        acceptedAt: now,
        offeredProduct: offer.offeredProduct || null,
        lastActivityAt: now,
      },
    });
  } catch (err) {
    if (reservedIds.length > 0) {
      await Product.updateMany(
        { _id: { $in: reservedIds }, reservedByExchange: exchange._id, status: 'RESERVED' },
        { $set: { status: 'AVAILABLE', reservedByExchange: null } }
      );
    }
    throw err;
  }

  const targetProduct = await Product.findById(exchange.targetProduct).select('title');

  await createSystemMessage(
    exchange._id,
    `${user.name} accepted offer v${offer.version}. Involved products are now reserved. Please coordinate handoff and both confirm once completed.`
  );

  await createNotification({
    recipient: offer.proposedBy,
    actor: user._id,
    type: 'OFFER_ACCEPTED',
    title: 'Your exchange offer was accepted!',
    message: `${user.name} accepted your offer (v${offer.version}) for "${targetProduct?.title || 'the listing'}".`,
    exchange: exchange._id,
    offer: offer._id,
    product: exchange.targetProduct,
  });

  await emitExchangeUpdated(exchange._id);
  return getPopulatedExchange(exchange._id);
};

export const rejectOffer = async ({ exchangeId, user, reason = '' }) => {
  const exchange = await Exchange.findById(exchangeId);
  if (!exchange) {
    throw new ApiError(404, 'Exchange not found.', 'EXCHANGE_NOT_FOUND');
  }

  assertExchangeParticipant(exchange, user._id);

  if (exchange.status !== 'PENDING') {
    throw new ApiError(
      409,
      `Cannot reject offer because this exchange is ${exchange.status.toLowerCase()}.`,
      'INVALID_EXCHANGE_STATE'
    );
  }

  const offer = await Offer.findById(exchange.currentOffer);
  if (!offer || offer.status !== 'PENDING') {
    throw new ApiError(409, 'Current offer is no longer pending.', 'INVALID_OFFER_STATE');
  }

  if (String(offer.respondingUser) !== String(user._id)) {
    throw new ApiError(403, 'Only the receiving party can reject this offer.', 'FORBIDDEN');
  }

  const wasExpired = await expireOfferIfPastDeadline(offer);
  if (wasExpired) {
    throw new ApiError(
      409,
      'This offer has already timed out because its response deadline passed.',
      'OFFER_TIMED_OUT'
    );
  }

  const now = new Date();
  const rejectedOffer = await Offer.findOneAndUpdate(
    { _id: offer._id, status: 'PENDING' },
    { $set: { status: 'REJECTED', respondedAt: now, respondedBy: user._id } },
    { new: true }
  );

  if (!rejectedOffer) {
    throw new ApiError(409, 'Offer state changed concurrently.', 'OFFER_CONFLICT');
  }

  await Exchange.findByIdAndUpdate(exchange._id, {
    $set: {
      status: 'REJECTED',
      lastActivityAt: now,
    },
  });

  const targetProduct = await Product.findById(exchange.targetProduct).select('title');
  const reasonNote = reason?.trim() ? ` Reason: "${reason.trim()}"` : '';

  await createSystemMessage(
    exchange._id,
    `${user.name} declined offer v${offer.version}.${reasonNote}`
  );

  await createNotification({
    recipient: offer.proposedBy,
    actor: user._id,
    type: 'OFFER_REJECTED',
    title: 'Exchange offer declined',
    message: `${user.name} declined your offer (v${offer.version}) for "${targetProduct?.title || 'the listing'}".`,
    exchange: exchange._id,
    offer: offer._id,
    product: exchange.targetProduct,
  });

  await emitExchangeUpdated(exchange._id);
  return getPopulatedExchange(exchange._id);
};

export const createCounterOffer = async ({
  exchangeId,
  user,
  offeredProductId = null,
  cashAmount = 0,
  cashDirection = 'INITIATOR_TO_RECIPIENT',
  note = '',
  deadline = null,
}) => {
  const exchange = await Exchange.findById(exchangeId);
  if (!exchange) {
    throw new ApiError(404, 'Exchange not found.', 'EXCHANGE_NOT_FOUND');
  }

  assertExchangeParticipant(exchange, user._id);

  if (exchange.status !== 'PENDING') {
    throw new ApiError(
      409,
      `Cannot counteroffer because this exchange is ${exchange.status.toLowerCase()}.`,
      'INVALID_EXCHANGE_STATE'
    );
  }

  const currentOffer = await Offer.findById(exchange.currentOffer);
  if (!currentOffer || currentOffer.status !== 'PENDING') {
    throw new ApiError(409, 'Current offer is no longer pending.', 'INVALID_OFFER_STATE');
  }

  if (String(currentOffer.respondingUser) !== String(user._id)) {
    throw new ApiError(
      403,
      'You must wait for the other party to respond before sending another counteroffer.',
      'FORBIDDEN'
    );
  }

  const wasExpired = await expireOfferIfPastDeadline(currentOffer);
  if (wasExpired) {
    throw new ApiError(
      409,
      'Cannot counteroffer because the previous offer already timed out.',
      'OFFER_TIMED_OUT'
    );
  }

  const targetProduct = await Product.findById(exchange.targetProduct);
  if (!targetProduct || targetProduct.status !== 'AVAILABLE') {
    throw new ApiError(
      409,
      'Target product is no longer available for exchange.',
      'PRODUCT_UNAVAILABLE'
    );
  }

  let offeredProduct = null;
  if (offeredProductId) {
    offeredProduct = await Product.findById(offeredProductId);
    if (!offeredProduct) {
      throw new ApiError(404, 'Selected offered product was not found.', 'PRODUCT_NOT_FOUND');
    }
    if (String(offeredProduct.owner) !== String(exchange.initiator)) {
      throw new ApiError(
        400,
        'Offered product in this exchange must belong to the initiator.',
        'INVALID_PRODUCT'
      );
    }
    if (offeredProduct.status !== 'AVAILABLE') {
      throw new ApiError(
        409,
        `Product "${offeredProduct.title}" is currently ${offeredProduct.status.toLowerCase()}.`,
        'PRODUCT_UNAVAILABLE'
      );
    }
  }

  const { offerType, cashAmount: normalizedCash, cashDirection: normalizedDirection } =
    determineOfferTypeAndCash({
      offeredProductId: offeredProduct?._id || null,
      cashAmount,
      cashDirection,
    });

  const resolvedDeadline = resolveDeadlineConfig(
    deadline || user.defaultResponseDeadline || { preset: 'NO_LIMIT' }
  );

  const now = new Date();
  const supersededOffer = await Offer.findOneAndUpdate(
    { _id: currentOffer._id, status: 'PENDING' },
    { $set: { status: 'COUNTERED', respondedAt: now, respondedBy: user._id } },
    { new: true }
  );

  if (!supersededOffer) {
    throw new ApiError(409, 'Offer state changed concurrently.', 'OFFER_CONFLICT');
  }

  const otherPartyId =
    String(user._id) === String(exchange.initiator) ? exchange.recipient : exchange.initiator;

  const newOffer = await Offer.create({
    exchange: exchange._id,
    version: currentOffer.version + 1,
    proposedBy: user._id,
    respondingUser: otherPartyId,
    requestedProduct: exchange.targetProduct,
    offeredProduct: offeredProduct?._id || null,
    offerType,
    cashAmount: normalizedCash,
    cashDirection: normalizedDirection,
    note: note?.trim() || '',
    deadlineConfig: {
      preset: resolvedDeadline.preset,
      durationMinutes: resolvedDeadline.durationMinutes,
      customValue: resolvedDeadline.customValue,
      customUnit: resolvedDeadline.customUnit,
      label: resolvedDeadline.label,
    },
    expiresAt: resolvedDeadline.expiresAt,
    status: 'PENDING',
  });

  await Exchange.findByIdAndUpdate(exchange._id, {
    $set: {
      currentOffer: newOffer._id,
      offeredProduct: offeredProduct?._id || null,
      offerCount: newOffer.version,
      lastActivityAt: now,
    },
  });

  const parts = [];
  if (offeredProduct) parts.push(`"${offeredProduct.title}"`);
  if (normalizedCash > 0) {
    const dirLabel =
      normalizedDirection === 'RECIPIENT_TO_INITIATOR' ? 'cash from owner' : 'cash from proposer';
    parts.push(`₹${normalizedCash.toLocaleString('en-IN')} (${dirLabel})`);
  }

  await createSystemMessage(
    exchange._id,
    `${user.name} sent counteroffer v${newOffer.version} (${parts.join(' + ')}) with response deadline: ${resolvedDeadline.label}.`
  );

  if (note?.trim()) {
    await Message.create({
      exchange: exchange._id,
      sender: user._id,
      type: 'TEXT',
      content: note.trim(),
      readBy: [user._id],
    });
  }

  await createNotification({
    recipient: otherPartyId,
    actor: user._id,
    type: 'COUNTEROFFER_RECEIVED',
    title: `Counteroffer v${newOffer.version} received`,
    message: `${user.name} sent a counteroffer for "${targetProduct.title}": ${parts.join(' + ')}.`,
    exchange: exchange._id,
    offer: newOffer._id,
    product: exchange.targetProduct,
  });

  await emitExchangeUpdated(exchange._id);
  return getPopulatedExchange(exchange._id);
};

export const confirmExchangeCompletion = async ({ exchangeId, user }) => {
  const exchange = await Exchange.findById(exchangeId);
  if (!exchange) {
    throw new ApiError(404, 'Exchange not found.', 'EXCHANGE_NOT_FOUND');
  }

  const { isInitiator } = assertExchangeParticipant(exchange, user._id);

  if (exchange.status !== 'ACCEPTED') {
    throw new ApiError(
      409,
      'Only accepted exchanges can be confirmed as completed.',
      'INVALID_EXCHANGE_STATE'
    );
  }

  if (isInitiator && exchange.initiatorConfirmed) {
    throw new ApiError(400, 'You have already confirmed completion of this exchange.', 'ALREADY_CONFIRMED');
  }
  if (!isInitiator && exchange.recipientConfirmed) {
    throw new ApiError(400, 'You have already confirmed completion of this exchange.', 'ALREADY_CONFIRMED');
  }

  const now = new Date();
  if (isInitiator) {
    exchange.initiatorConfirmed = true;
    exchange.initiatorConfirmedAt = now;
  } else {
    exchange.recipientConfirmed = true;
    exchange.recipientConfirmedAt = now;
  }
  exchange.lastActivityAt = now;

  const bothConfirmed = exchange.initiatorConfirmed && exchange.recipientConfirmed;
  const otherPartyId = isInitiator ? exchange.recipient : exchange.initiator;

  if (bothConfirmed) {
    exchange.status = 'COMPLETED';
    exchange.completedAt = now;
    await exchange.save();

    await Product.updateMany(
      { reservedByExchange: exchange._id, status: 'RESERVED' },
      { $set: { status: 'EXCHANGED', reservedByExchange: null } }
    );

    await User.updateMany(
      { _id: { $in: [exchange.initiator, exchange.recipient] } },
      { $inc: { completedSwapsCount: 1 } }
    );

    const targetProduct = await Product.findById(exchange.targetProduct).select('title');

    await createSystemMessage(
      exchange._id,
      `Both parties confirmed completion! Exchange is now marked COMPLETED.`
    );

    await Promise.all([
      createNotification({
        recipient: exchange.initiator,
        actor: user._id,
        type: 'EXCHANGE_COMPLETED',
        title: 'Exchange completed!',
        message: `Your exchange for "${targetProduct?.title || 'the product'}" is now completed.`,
        exchange: exchange._id,
        product: exchange.targetProduct,
      }),
      createNotification({
        recipient: exchange.recipient,
        actor: user._id,
        type: 'EXCHANGE_COMPLETED',
        title: 'Exchange completed!',
        message: `Your exchange for "${targetProduct?.title || 'the product'}" is now completed.`,
        exchange: exchange._id,
        product: exchange.targetProduct,
      }),
    ]);
  } else {
    await exchange.save();
    const targetProduct = await Product.findById(exchange.targetProduct).select('title');

    await createSystemMessage(
      exchange._id,
      `${user.name} confirmed that the exchange was completed. Waiting for the other party to confirm.`
    );

    await createNotification({
      recipient: otherPartyId,
      actor: user._id,
      type: 'EXCHANGE_COMPLETION_CONFIRMED',
      title: 'Completion confirmation needed',
      message: `${user.name} confirmed completion for "${targetProduct?.title || 'the product'}". Confirm on your side to finalize.`,
      exchange: exchange._id,
      product: exchange.targetProduct,
    });
  }

  await emitExchangeUpdated(exchange._id);
  return getPopulatedExchange(exchange._id);
};

export const cancelExchange = async ({ exchangeId, user, reason = '' }) => {
  const exchange = await Exchange.findById(exchangeId);
  if (!exchange) {
    throw new ApiError(404, 'Exchange not found.', 'EXCHANGE_NOT_FOUND');
  }

  const { isInitiator } = assertExchangeParticipant(exchange, user._id);

  if (!['PENDING', 'ACCEPTED'].includes(exchange.status)) {
    throw new ApiError(
      409,
      `Cannot cancel an exchange that is already ${exchange.status.toLowerCase()}.`,
      'INVALID_EXCHANGE_STATE'
    );
  }

  const now = new Date();
  const currentOffer = await Offer.findById(exchange.currentOffer);

  if (exchange.status === 'PENDING') {
    if (!currentOffer || String(currentOffer.proposedBy) !== String(user._id)) {
      throw new ApiError(
        403,
        'Only the user who sent the current pending offer can withdraw it. Use Reject if you received it.',
        'FORBIDDEN'
      );
    }

    const cancelledExchange = await Exchange.findOneAndUpdate(
      { _id: exchange._id, status: 'PENDING' },
      {
        $set: {
          status: 'CANCELLED',
          cancelledAt: now,
          cancelledBy: user._id,
          cancellationReason: reason?.trim() || 'Withdrawn by proposer',
          lastActivityAt: now,
        },
      },
      { new: true }
    );

    if (!cancelledExchange) {
      throw new ApiError(409, 'Exchange status changed concurrently.', 'EXCHANGE_CONFLICT');
    }

    await Offer.findOneAndUpdate(
      { _id: currentOffer._id, status: 'PENDING' },
      { $set: { status: 'CANCELLED', respondedAt: now, respondedBy: user._id } }
    );
  } else {
    // ACCEPTED exchange safe cancellation: restore any products reserved by this exchange
    const cancelledExchange = await Exchange.findOneAndUpdate(
      { _id: exchange._id, status: 'ACCEPTED' },
      {
        $set: {
          status: 'CANCELLED',
          cancelledAt: now,
          cancelledBy: user._id,
          cancellationReason: reason?.trim() || 'Cancelled after acceptance',
          lastActivityAt: now,
        },
      },
      { new: true }
    );

    if (!cancelledExchange) {
      throw new ApiError(409, 'Exchange status changed concurrently.', 'EXCHANGE_CONFLICT');
    }

    await Product.updateMany(
      { reservedByExchange: exchange._id, status: 'RESERVED' },
      { $set: { status: 'AVAILABLE', reservedByExchange: null } }
    );
  }

  const otherPartyId = isInitiator ? exchange.recipient : exchange.initiator;
  const targetProduct = await Product.findById(exchange.targetProduct).select('title');
  const reasonNote = reason?.trim() ? ` Reason: "${reason.trim()}"` : '';

  await createSystemMessage(
    exchange._id,
    `${user.name} cancelled this exchange.${reasonNote}${
      exchange.status === 'ACCEPTED' ? ' Reserved listings have been restored to Available.' : ''
    }`
  );

  await createNotification({
    recipient: otherPartyId,
    actor: user._id,
    type: 'EXCHANGE_CANCELLED',
    title: 'Exchange cancelled',
    message: `${user.name} cancelled the exchange for "${targetProduct?.title || 'the listing'}".`,
    exchange: exchange._id,
    product: exchange.targetProduct,
  });

  await emitExchangeUpdated(exchange._id);
  return getPopulatedExchange(exchange._id);
};
