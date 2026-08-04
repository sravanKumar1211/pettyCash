import { Op } from 'sequelize';
import { Notification, UserFcmToken } from '../models/index.js';
import ApiResponse from '../utils/apiResponse.js';

class NotificationController {
  async getNotifications(req, res, next) {
    try {
      const { search = '', unreadOnly = 'false', page = 1, limit = 10 } = req.query;

      const whereClause = { userId: req.user.id };

      if (unreadOnly === 'true') {
        whereClause.isRead = false;
      }

      if (search && search.trim() !== '') {
        const query = `%${search.trim()}%`;
        whereClause[Op.or] = [
          { title: { [Op.like]: query } },
          { message: { [Op.like]: query } },
        ];
      }

      const offset = (Math.max(1, parseInt(page)) - 1) * parseInt(limit);

      const { rows, count } = await Notification.findAndCountAll({
        where: whereClause,
        order: [['createdAt', 'DESC']],
        limit: parseInt(limit),
        offset,
      });

      const unreadCount = await Notification.count({
        where: { userId: req.user.id, isRead: false },
      });

      return ApiResponse.success(res, 'Notifications loaded.', {
        notifications: rows,
        unreadCount,
        totalItems: count,
        totalPages: Math.ceil(count / parseInt(limit)) || 1,
        currentPage: parseInt(page),
      });
    } catch (error) {
      next(error);
    }
  }

  async markAsRead(req, res, next) {
    try {
      const notification = await Notification.findOne({
        where: { id: req.params.id, userId: req.user.id },
      });

      if (!notification) {
        return ApiResponse.error(res, 'Notification not found', null, 404);
      }

      await notification.update({
        isRead: true,
        readAt: new Date(),
      });

      return ApiResponse.success(res, 'Notification marked as read.', notification);
    } catch (error) {
      next(error);
    }
  }

  async markAllAsRead(req, res, next) {
    try {
      await Notification.update(
        { isRead: true, readAt: new Date() },
        { where: { userId: req.user.id, isRead: false } }
      );

      return ApiResponse.success(res, 'All notifications marked as read.');
    } catch (error) {
      next(error);
    }
  }

  async deleteNotification(req, res, next) {
    try {
      const notification = await Notification.findOne({
        where: { id: req.params.id, userId: req.user.id },
      });

      if (!notification) {
        return ApiResponse.error(res, 'Notification not found', null, 404);
      }

      await notification.destroy();
      return ApiResponse.success(res, 'Notification deleted successfully.');
    } catch (error) {
      next(error);
    }
  }

  async registerFcmToken(req, res, next) {
    try {
      const { fcmToken, deviceName, browser, platform } = req.body;
      if (!fcmToken) {
        return ApiResponse.error(res, 'FCM token is required', null, 400);
      }

      const existing = await UserFcmToken.findOne({ where: { fcmToken } });
      if (existing) {
        await existing.update({
          userId: req.user.id,
          deviceName: deviceName || existing.deviceName,
          browser: browser || existing.browser,
          platform: platform || existing.platform,
          isActive: true,
        });
        return ApiResponse.success(res, 'FCM token updated successfully.', existing);
      } else {
        const newToken = await UserFcmToken.create({
          userId: req.user.id,
          fcmToken,
          deviceName: deviceName || 'Web Browser',
          browser: browser || 'Browser',
          platform: platform || 'Web',
          isActive: true,
        });
        return ApiResponse.success(res, 'FCM token registered successfully.', newToken, 201);
      }
    } catch (error) {
      next(error);
    }
  }

  async deactivateFcmToken(req, res, next) {
    try {
      const { fcmToken } = req.body;
      if (fcmToken) {
        await UserFcmToken.destroy({ where: { fcmToken } });
      } else {
        await UserFcmToken.destroy({ where: { userId: req.user.id } });
      }
      return ApiResponse.success(res, 'FCM token deactivated/removed.');
    } catch (error) {
      next(error);
    }
  }
}

export default new NotificationController();
