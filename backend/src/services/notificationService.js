import { notifyUser, notifyUsers, notifyAll, notifyRole } from '../config/socket.js';
import logger from '../utils/logger.js';

class NotificationService {
  async sendPushNotification(token, title, body, data = {}) {
    logger.info(`📲 [Socket.IO Notification] Title: ${title} | Body: ${body}`);
    if (data.userId) {
      notifyUser(data.userId, { title, body, metadata: data });
    } else if (data.role) {
      notifyRole(data.role, { title, body, metadata: data });
    } else {
      notifyAll({ title, body, metadata: data });
    }
    return `socket-notification-${Date.now()}`;
  }

  async sendToUser(userId, title, body, data = {}) {
    if (!userId) return;
    notifyUser(userId, { title, body, metadata: data });
  }

  async sendToUsers(userIds, title, body, data = {}) {
    if (!userIds || userIds.length === 0) return;
    notifyUsers(userIds, { title, body, metadata: data });
  }

  async sendToAll(title, body, data = {}) {
    notifyAll({ title, body, metadata: data });
  }
}

export default new NotificationService();
