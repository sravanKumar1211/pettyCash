import { Worker } from 'bullmq';
import connection from '../queues/connection.js';
import notificationService from '../services/notificationService.js';
import { Notification } from '../models/index.js';
import logger from '../utils/logger.js';

const notificationWorker = new Worker('notification-queue', async (job) => {
  logger.info(`📱 Processing notification job: ${job.name} (ID: ${job.id})`);
  const { token, userId, title, body, data, type } = job.data;

  // 1. Create In-App Notification entry in database if userId present
  if (userId || (data && data.requestId)) {
    try {
      const targetUserId = userId || data.userId;
      if (targetUserId) {
        await Notification.create({
          userId: targetUserId,
          title,
          message: body,
          type: type || 'WORKFLOW',
          metadata: data || {},
        });
      }
    } catch (err) {
      logger.error('Failed to create in-app Notification record:', err.message);
    }
  }

  // 2. Dispatch FCM Push Notification
  switch (job.name) {
    case 'status-changed':
      await notificationService.sendPushNotification(token, title, body, data);
      break;
    default:
      logger.warn(`⚠️ Unknown notification job name: ${job.name}`);
  }
}, {
  connection,
  concurrency: 5,
});

notificationWorker.on('completed', (job) => {
  logger.info(`✅ Notification job ${job.id} (${job.name}) has completed.`);
});

notificationWorker.on('failed', (job, err) => {
  logger.error(`❌ Notification job ${job.id} (${job.name}) failed: ${err.message}`);
});

export default notificationWorker;
