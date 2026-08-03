import emailQueue from '../queues/emailQueue.js';
import notificationQueue from '../queues/notificationQueue.js';
import logger from '../utils/logger.js';

class QueueService {
  async addEmailJob(name, data) {
    try {
      await emailQueue.add(name, data);
      logger.info(`💼 Enqueued email job: ${name}`);
    } catch (error) {
      logger.error(`❌ Failed to enqueue email job ${name}:`, error);
    }
  }

  async addNotificationJob(name, data) {
    try {
      await notificationQueue.add(name, data);
      logger.info(`💼 Enqueued notification job: ${name}`);
    } catch (error) {
      logger.error(`❌ Failed to enqueue notification job ${name}:`, error);
    }
  }
}

export default new QueueService();
