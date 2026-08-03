import adminService from '../services/adminService.js';
import ApiResponse from '../utils/apiResponse.js';

class AdminController {
  // Staff Users
  async getUsers(req, res, next) {
    try {
      const users = await adminService.getUsers(req.query);
      return ApiResponse.success(res, 'Users loaded.', users);
    } catch (error) {
      next(error);
    }
  }

  async createUser(req, res, next) {
    try {
      const user = await adminService.createUser(req.body);
      return ApiResponse.success(res, 'User created successfully.', user, 201);
    } catch (error) {
      next(error);
    }
  }

  async updateUserRole(req, res, next) {
    try {
      const user = await adminService.updateUserRole(req.params.id, req.body.role);
      return ApiResponse.success(res, 'User role updated.', user);
    } catch (error) {
      next(error);
    }
  }

  async toggleUserVerification(req, res, next) {
    try {
      const user = await adminService.toggleUserVerification(req.params.id);
      return ApiResponse.success(res, 'User verification status updated.', user);
    } catch (error) {
      next(error);
    }
  }

  // Categories
  async getCategories(req, res, next) {
    try {
      const categories = await adminService.getCategories();
      return ApiResponse.success(res, 'Categories loaded.', categories);
    } catch (error) {
      next(error);
    }
  }

  async createCategory(req, res, next) {
    try {
      const category = await adminService.createCategory(req.body);
      return ApiResponse.success(res, 'Category created.', category, 201);
    } catch (error) {
      next(error);
    }
  }

  async updateCategory(req, res, next) {
    try {
      const category = await adminService.updateCategory(req.params.id, req.body);
      return ApiResponse.success(res, 'Category updated.', category);
    } catch (error) {
      next(error);
    }
  }

  async deleteCategory(req, res, next) {
    try {
      await adminService.deleteCategory(req.params.id);
      return ApiResponse.success(res, 'Category deleted.');
    } catch (error) {
      next(error);
    }
  }

  // Holidays
  async getHolidays(req, res, next) {
    try {
      const holidays = await adminService.getHolidays();
      return ApiResponse.success(res, 'Holidays loaded.', holidays);
    } catch (error) {
      next(error);
    }
  }

  async createHoliday(req, res, next) {
    try {
      const holiday = await adminService.createHoliday(req.body);
      return ApiResponse.success(res, 'Holiday date recorded.', holiday, 201);
    } catch (error) {
      next(error);
    }
  }

  async deleteHoliday(req, res, next) {
    try {
      await adminService.deleteHoliday(req.params.id);
      return ApiResponse.success(res, 'Holiday deleted.');
    } catch (error) {
      next(error);
    }
  }

  // Settings
  async getSettings(req, res, next) {
    try {
      const settings = await adminService.getSettings();
      return ApiResponse.success(res, 'System settings loaded.', settings);
    } catch (error) {
      next(error);
    }
  }

  async updateSettings(req, res, next) {
    try {
      const settings = await adminService.updateSettings(req.body.settings);
      return ApiResponse.success(res, 'System settings updated.', settings);
    } catch (error) {
      next(error);
    }
  }

  // Bulk Actions
  async executeBulkAction(req, res, next) {
    try {
      const results = await adminService.executeBulkAction(req.user, req.body);
      return ApiResponse.success(res, 'Bulk action executed.', results);
    } catch (error) {
      next(error);
    }
  }

  // Audit Logs
  async getAuditLogs(req, res, next) {
    try {
      const logs = await adminService.getAuditLogs(req.query);
      return ApiResponse.success(res, 'Global audit logs loaded.', logs);
    } catch (error) {
      next(error);
    }
  }
}

export default new AdminController();
