import { Worker } from 'bullmq';
import connection from '../queues/connection.js';
import notificationService from '../services/notificationService.js';
import { Notification } from '../models/index.js';
import logger from '../utils/logger.js';

const notificationWorker = new Worker('notification-queue', async (job) => {
  logger.info(`📱 Processing notification job: ${job.name} (ID: ${job.id})`);
  const { token, userId, userIds, title, body, data, type } = job.data;

  // 1. Create In-App Notification entries in database
  const targetUserIds = userIds || (userId ? [userId] : (data && data.userId ? [data.userId] : []));

  for (const uid of targetUserIds) {
    try {
      await Notification.create({
        userId: uid,
        title,
        message: body,
        type: type || 'WORKFLOW',
        metadata: data || {},
      });
    } catch (err) {
      logger.error(`Failed to create in-app Notification record for user ${uid}:`, err.message);
    }
  }

  // 2. Dispatch FCM Push Notifications
  try {
    if (token) {
      await notificationService.sendPushNotification(token, title, body, data);
    } else if (userIds && userIds.length > 0) {
      await notificationService.sendToUsers(userIds, title, body, data);
    } else if (userId || (data && data.userId)) {
      const uid = userId || data.userId;
      await notificationService.sendToUser(uid, title, body, data);
    }
  } catch (err) {
    logger.error('Error dispatching push notification in worker:', err.message);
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
