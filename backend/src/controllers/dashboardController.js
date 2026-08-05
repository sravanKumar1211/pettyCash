import requestService from '../services/requestService.js';
import ApiResponse from '../utils/apiResponse.js';

class DashboardController {
  async getStats(req, res, next) {
    try {
      const stats = await requestService.getDashboardStats(req.user, req.query);
      return ApiResponse.success(res, 'Dashboard stats compiled successfully.', stats);
    } catch (error) {
      next(error);
    }
  }
}

export default new DashboardController();
