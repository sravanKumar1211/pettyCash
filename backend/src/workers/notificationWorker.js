import { Worker } from 'bullmq';
import connection from '../queues/connection.js';
import { Notification } from '../models/index.js';
import { notifyUsers, notifyRole } from '../config/socket.js';
import logger from '../utils/logger.js';

const notificationWorker = new Worker(
  'notification-queue',
  async (job) => {
    logger.info(`📱 Processing notification job: ${job.name} (ID: ${job.id})`);
    const { token, userId, userIds, title, body, data, type } = job.data;

    // 1. Create In-App Notification entries in database
    const targetUserIds = userIds || (userId ? [userId] : data && data.userId ? [data.userId] : []);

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

    // 2. Dispatch Real-time Socket.IO Notifications
    try {
      if (data && data.role) {
        notifyRole(data.role, { title, body, metadata: data });
      }
      if (targetUserIds && targetUserIds.length > 0) {
        notifyUsers(targetUserIds, { title, body, metadata: data });
      }
    } catch (err) {
      logger.error('Error dispatching Socket.IO real-time notification in worker:', err.message);
    }
  },
  {
    connection,
    concurrency: 5,
  }
);

notificationWorker.on('completed', (job) => {
  logger.info(`✅ Notification job ${job.id} (${job.name}) has completed.`);
});

notificationWorker.on('failed', (job, err) => {
  logger.error(`❌ Notification job ${job.id} (${job.name}) failed: ${err.message}`);
});

export default notificationWorker;
