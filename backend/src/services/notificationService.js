import admin, { isFirebaseInitialized } from '../config/firebaseAdmin.js';
import { UserFcmToken } from '../models/index.js';
import logger from '../utils/logger.js';

class NotificationService {
  constructor() {
    this.enabled = isFirebaseInitialized;
  }

  // Handle automatic cleanup of invalid/unregistered FCM tokens
  async handleInvalidToken(token, errorCode = '') {
    try {
      logger.warn(`⚠️ Deactivating stale/invalid FCM token: ${token.substring(0, 15)}... (Code: ${errorCode})`);
      await UserFcmToken.update(
        { isActive: false },
        { where: { fcmToken: token } }
      );
    } catch (err) {
      logger.error(`❌ Failed to cleanup invalid FCM token:`, err);
    }
  }

  // Send single token push notification
  async sendPushNotification(token, title, body, data = {}) {
    if (!token) return null;

    const stringifiedData = {};
    Object.keys(data).forEach(k => {
      stringifiedData[k] = data[k] !== null && data[k] !== undefined ? String(data[k]) : '';
    });

    if (this.enabled) {
      try {
        const message = {
          token,
          notification: { title, body },
          data: stringifiedData,
        };
        const response = await admin.messaging().send(message);
        logger.info(`🔥 FCM push notification sent: ${response}`);
        return response;
      } catch (error) {
        logger.error(`❌ Error sending push notification:`, error.message);
        const code = error.code || error.errorInfo?.code || '';
        if (
          code === 'messaging/registration-token-not-registered' ||
          code === 'messaging/invalid-registration-token' ||
          code === 'messaging/invalid-argument'
        ) {
          await this.handleInvalidToken(token, code);
        }
        return null;
      }
    } else {
      logger.info(`📲 [MOCK PUSH] TITLE: ${title} | BODY: ${body}`);
      return `mock-push-id-${Date.now()}`;
    }
  }

  // Send push notification to a single user across all their active devices
  async sendToUser(userId, title, body, data = {}) {
    if (!userId) return;
    try {
      const tokenRecords = await UserFcmToken.findAll({
        where: { userId, isActive: true },
      });

      if (!tokenRecords || tokenRecords.length === 0) {
        logger.info(`ℹ️ No active FCM tokens found for user ${userId}.`);
        return;
      }

      const tokens = tokenRecords.map(r => r.fcmToken);
      await this.sendToTokens(tokens, title, body, data);
    } catch (error) {
      logger.error(`❌ Error in sendToUser for user ${userId}:`, error.message);
    }
  }

  // Send push notification to multiple users
  async sendToUsers(userIds, title, body, data = {}) {
    if (!userIds || userIds.length === 0) return;
    try {
      const tokenRecords = await UserFcmToken.findAll({
        where: { userId: userIds, isActive: true },
      });

      if (!tokenRecords || tokenRecords.length === 0) return;

      const tokens = tokenRecords.map(r => r.fcmToken);
      await this.sendToTokens(tokens, title, body, data);
    } catch (error) {
      logger.error('❌ Error in sendToUsers:', error.message);
    }
  }

  // Send to array of tokens using sendEachForMulticast
  async sendToTokens(tokens, title, body, data = {}) {
    if (!tokens || tokens.length === 0) return;

    const uniqueTokens = [...new Set(tokens)];
    const stringifiedData = {};
    Object.keys(data).forEach(k => {
      stringifiedData[k] = data[k] !== null && data[k] !== undefined ? String(data[k]) : '';
    });

    if (this.enabled) {
      try {
        const response = await admin.messaging().sendEachForMulticast({
          tokens: uniqueTokens,
          notification: { title, body },
          data: stringifiedData,
        });

        logger.info(`🔥 Multicast sent: ${response.successCount} success, ${response.failureCount} failed out of ${uniqueTokens.length} tokens.`);

        if (response.failureCount > 0) {
          response.responses.forEach(async (res, idx) => {
            if (!res.success && res.error) {
              const code = res.error.code || res.error.errorInfo?.code || '';
              if (
                code === 'messaging/registration-token-not-registered' ||
                code === 'messaging/invalid-registration-token'
              ) {
                await this.handleInvalidToken(uniqueTokens[idx], code);
              }
            }
          });
        }
      } catch (error) {
        logger.error('❌ Error in multicast sendToTokens:', error.message);
      }
    } else {
      logger.info(`📲 [MOCK MULTICAST PUSH] TOKENS: ${uniqueTokens.length} | TITLE: ${title} | BODY: ${body}`);
    }
  }

  // Broadcast notification to all active devices
  async sendToAll(title, body, data = {}) {
    try {
      const tokenRecords = await UserFcmToken.findAll({
        where: { isActive: true },
      });
      const tokens = tokenRecords.map(r => r.fcmToken);
      await this.sendToTokens(tokens, title, body, data);
    } catch (error) {
      logger.error('❌ Error in broadcast sendToAll:', error.message);
    }
  }
}

export default new NotificationService();
