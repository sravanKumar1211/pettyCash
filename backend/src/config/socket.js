import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import env from './env.js';
import logger from '../utils/logger.js';

let io = null;

export const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL || '*',
      credentials: true,
    },
  });

  // Authentication Middleware
  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) {
        return next(new Error('Authentication error: Token required'));
      }
      const decoded = jwt.verify(token, env.JWT_SECRET);
      socket.user = decoded;
      next();
    } catch (err) {
      logger.error('Socket authentication failed:', err.message);
      return next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    logger.info(
      `🔌 Socket connected: User ${user.name} (${user.id}, Role: ${user.role}) [Socket ID: ${socket.id}]`
    );

    // Join user room & role-based room
    socket.join(`user_${user.id}`);
    if (user.role) {
      socket.join(user.role); // Rooms: 'Staff', 'Principal', 'Finance Head'
    }

    socket.on('disconnect', () => {
      logger.info(`🔌 Socket disconnected: User ${user.name} (${user.id})`);
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    logger.warn('Socket.io has not been initialized yet.');
  }
  return io;
};

export const notifyUser = (userId, data) => {
  if (io) {
    io.to(`user_${userId}`).emit('notification', data);
    io.to(`user_${userId}`).emit('wallet_updated', data);
  }
};

export const notifyUsers = (userIds, data) => {
  if (io && userIds && userIds.length > 0) {
    userIds.forEach((uid) => {
      io.to(`user_${uid}`).emit('notification', data);
      io.to(`user_${uid}`).emit('wallet_updated', data);
    });
  }
};

export const notifyRole = (role, data) => {
  if (io && role) {
    io.to(role).emit('notification', data);
  }
};

export const notifyAll = (data) => {
  if (io) {
    io.emit('notification', data);
  }
};

export const notifyAllWalletUpdate = (data) => {
  if (io) {
    io.emit('wallet_updated', data);
  }
};
