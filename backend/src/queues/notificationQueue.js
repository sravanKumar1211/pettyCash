import { Queue } from 'bullmq';
import connection from './connection.js';

const notificationQueue = new Queue('notification-queue', {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5000,
    },
    removeOnComplete: true,
    removeOnFail: false,
  },
});

export default notificationQueue;
