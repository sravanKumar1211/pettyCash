import expenseService from '../services/expenseService.js';
import ApiResponse from '../utils/apiResponse.js';

class ExpenseController {
  async createExpense(req, res, next) {
    try {
      const files = req.files || {};
      const result = await expenseService.createExpense(req.user, req.body, files);
      return ApiResponse.success(
        res,
        'Expense entry recorded and wallet balance updated.',
        result,
        201
      );
    } catch (error) {
      next(error);
    }
  }

  async getExpenses(req, res, next) {
    try {
      const result = await expenseService.getExpenses(req.user, req.query);
      return ApiResponse.success(res, 'Expenses list loaded.', result);
    } catch (error) {
      next(error);
    }
  }

  async getExpenseStats(req, res, next) {
    try {
      const stats = await expenseService.getExpenseStats(req.user.id, req.user.role, req.query);
      return ApiResponse.success(res, 'Expense statistics compiled successfully.', stats);
    } catch (error) {
      next(error);
    }
  }
}

export default new ExpenseController();
