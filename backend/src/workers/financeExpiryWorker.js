import cron from 'node-cron';
import { Op } from 'sequelize';
import { sequelize, PettyCashRequest, RequestAuditLog } from '../models/index.js';
import { isWorkingDaysExpired } from '../utils/workingDaysHelper.js';
import { REQUEST_STATUS } from '../utils/stateMachine.js';
import queueService from '../services/queueService.js';
import logger from '../utils/logger.js';

export const checkFinanceExpirations = async () => {
  try {
    logger.info('⏰ Running 4-Working-Day Finance Expiration audit scan...');

    // Find requests currently in Finance review
    const pendingFinanceRequests = await PettyCashRequest.findAll({
      where: {
        status: {
          [Op.in]: [REQUEST_STATUS.APPROVED_PRINCIPAL, REQUEST_STATUS.PARTIAL_APPROVED_PRINCIPAL],
        },
      },
    });

    for (const req of pendingFinanceRequests) {
      const referenceDate = req.principalActionDate || req.updatedAt;
      if (await isWorkingDaysExpired(referenceDate, 4)) {
        logger.warn(
          `⏳ Request ${req.id} ("${req.title}") expired after 4 working days in Finance. Returning to Principal.`
        );

        const t = await sequelize.transaction();
        try {
          const oldStatus = req.status;

          // Transition status to EXPIRED_RETURNED
          await req.update(
            {
              status: REQUEST_STATUS.EXPIRED_RETURNED,
            },
            { transaction: t }
          );

          // Audit log entry
          await RequestAuditLog.create(
            {
              requestId: req.id,
              fromStatus: oldStatus,
              toStatus: REQUEST_STATUS.EXPIRED_RETURNED,
              actionBy: req.principalId || req.userId,
              actionRole: 'SYSTEM',
              comment:
                'Automatically returned to Principal review due to 4 working days Finance inactivity.',
            },
            { transaction: t }
          );

          // Notify Principal and Staff in DB
          const principalId = req.principalId;
          const notifyUserIds = new Set([req.userId]);
          if (principalId) notifyUserIds.add(principalId);

          // Import Notification model dynamically if needed or from index
          const { Notification: NotificationModel, User: UserModel } =
            await import('../models/index.js');
          if (!principalId) {
            const principals = await UserModel.findAll({ where: { role: 'Principal' } });
            principals.forEach((p) => notifyUserIds.add(p.id));
          }

          for (const uId of notifyUserIds) {
            await NotificationModel.create(
              {
                userId: uId,
                title: 'Finance Approval Expired',
                message: `Finance approval expired for request "${req.title}". Returned to Principal.`,
                type: 'WORKFLOW',
                metadata: { requestId: req.id },
              },
              { transaction: t }
            );
          }

          await t.commit();

          // Enqueue alert notifications
          await queueService.addNotificationJob('status-changed', {
            token: `mock-token-${req.userId}`,
            title: 'Finance Review Expired',
            body: `Your request "${req.title}" was automatically returned to Principal because 4 working days elapsed without Finance decision.`,
            data: { requestId: req.id },
          });
        } catch (txErr) {
          await t.rollback();
          logger.error(
            `❌ Transaction failed during expiration rollback for request ${req.id}:`,
            txErr
          );
        }
      }
    }
  } catch (error) {
    logger.error('❌ Error during Finance Expiration Audit:', error);
  }
};

// Schedule job to run daily at midnight
cron.schedule('0 0 * * *', () => {
  checkFinanceExpirations();
});

export default checkFinanceExpirations;
