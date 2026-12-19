import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import Exchange from '../models/Exchange.js';

let ioInstance = null;

export const initSocket = (httpServer, allowedOrigins) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });

  ioInstance.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers.authorization?.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.split(' ')[1]
          : null);

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = String(decoded.id);
      return next();
    } catch {
      return next(new Error('Invalid authentication token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const userRoom = `user:${socket.userId}`;
    socket.join(userRoom);

    socket.on('exchange:join', async (exchangeId, callback) => {
      try {
        if (!exchangeId) return callback?.({ ok: false, message: 'Missing exchangeId' });
        const exchange = await Exchange.findById(exchangeId).select('initiator recipient');
        if (!exchange) return callback?.({ ok: false, message: 'Exchange not found' });

        const isParticipant =
          String(exchange.initiator) === socket.userId ||
          String(exchange.recipient) === socket.userId;

        if (!isParticipant) {
          return callback?.({ ok: false, message: 'Not authorized for this exchange' });
        }

        socket.join(`exchange:${exchangeId}`);
        return callback?.({ ok: true });
      } catch (err) {
        return callback?.({ ok: false, message: err.message });
      }
    });

    socket.on('exchange:leave', (exchangeId) => {
      if (exchangeId) {
        socket.leave(`exchange:${exchangeId}`);
      }
    });

    socket.on('exchange:typing', ({ exchangeId, isTyping }) => {
      if (!exchangeId) return;
      socket.to(`exchange:${exchangeId}`).emit('exchange:typing', {
        exchangeId,
        userId: socket.userId,
        isTyping: Boolean(isTyping),
      });
    });
  });

  return ioInstance;
};

export const getIO = () => ioInstance;

export const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${String(userId)}`).emit(event, payload);
};

export const emitToExchange = (exchangeId, event, payload) => {
  if (!ioInstance || !exchangeId) return;
  ioInstance.to(`exchange:${String(exchangeId)}`).emit(event, payload);
};
