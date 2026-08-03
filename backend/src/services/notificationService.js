import admin from 'firebase-admin';
import env from '../config/env.js';
import logger from '../utils/logger.js';

class NotificationService {
  constructor() {
    this.enabled = false;
    if (env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) {
      try {
        admin.initializeApp({
          credential: admin.credential.cert({
            projectId: env.FIREBASE_PROJECT_ID,
            clientEmail: env.FIREBASE_CLIENT_EMAIL,
            privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
          }),
        });
        this.enabled = true;
        logger.info('🔥 Firebase Admin SDK initialized successfully for FCM.');
      } catch (error) {
        logger.error('❌ Failed to initialize Firebase Admin SDK:', error);
      }
    } else {
      logger.warn('⚠️ Firebase credentials missing. FCM running in mock mode.');
    }
  }

  async sendPushNotification(token, title, body, data = {}) {
    if (this.enabled) {
      try {
        const message = {
          token,
          notification: {
            title,
            body,
          },
          data,
        };
        const response = await admin.messaging().send(message);
        logger.info(`🔥 FCM push notification sent successfully: ${response}`);
        return response;
      } catch (error) {
        logger.error(`❌ Error sending push notification to token ${token}:`, error);
        throw error;
      }
    } else {
      logger.info(`📲 [MOCK PUSH] TOKEN: ${token} | TITLE: ${title} | BODY: ${body} | DATA: ${JSON.stringify(data)}`);
      return `mock-push-id-${Date.now()}`;
    }
  }
}

export default new NotificationService();
