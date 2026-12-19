import Notification from '../models/Notification.js';
import { emitToUser } from './socketService.js';

export const createNotification = async ({
  recipient,
  actor = null,
  type,
  title,
  message,
  exchange = null,
  offer = null,
  product = null,
}) => {
  const notification = await Notification.create({
    recipient,
    actor,
    type,
    title,
    message,
    exchange,
    offer,
    product,
  });

  const populated = await Notification.findById(notification._id)
    .populate('actor', 'name avatar')
    .populate('product', 'title images')
    .lean();

  const unreadCount = await Notification.countDocuments({
    recipient,
    isRead: false,
  });

  emitToUser(recipient, 'notification:new', {
    notification: populated,
    unreadCount,
  });

  return populated;
};
