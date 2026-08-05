import { Worker } from 'bullmq';
import connection from '../queues/connection.js';
import mailService from '../services/mailService.js';
import logger from '../utils/logger.js';

const emailWorker = new Worker(
  'email-queue',
  async (job) => {
    logger.info(`📨 Processing email job: ${job.name} (ID: ${job.id})`);
    const { email, name, token, otp } = job.data;

    switch (job.name) {
      case 'verification-email':
        await mailService.sendVerificationEmail(email, name, token);
        break;
      case 'reset-password-email':
        await mailService.sendResetPasswordEmail(email, name, token);
        break;
      case 'otp-email':
        await mailService.sendEmailOtp(email, name, otp);
        break;
      default:
        logger.warn(`⚠️ Unknown email job name: ${job.name}`);
    }
  },
  {
    connection,
    concurrency: 5,
  }
);

emailWorker.on('completed', (job) => {
  logger.info(`✅ Email job ${job.id} (${job.name}) has completed.`);
});

emailWorker.on('failed', (job, err) => {
  logger.error(`❌ Email job ${job.id} (${job.name}) failed: ${err.message}`);
});

export default emailWorker;
