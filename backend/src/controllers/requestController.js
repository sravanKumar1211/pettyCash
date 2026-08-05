import requestService from '../services/requestService.js';
import ApiResponse from '../utils/apiResponse.js';

class RequestController {
  async createRequest(req, res, next) {
    try {
      const ip = req.headers['x-forwarded-for'] || req.ip || '127.0.0.1';
      const request = await requestService.createRequest(req.user.id, req.body, ip);
      return ApiResponse.success(res, 'Petty cash request created successfully.', request, 201);
    } catch (error) {
      next(error);
    }
  }

  async getRequests(req, res, next) {
    try {
      const requests = await requestService.getRequests(req.user);
      return ApiResponse.success(res, 'Requests list loaded.', requests);
    } catch (error) {
      next(error);
    }
  }

  async getRequestById(req, res, next) {
    try {
      const request = await requestService.getRequestById(req.params.id, req.user);
      if (!request) {
        return ApiResponse.error(res, 'Request not found', null, 404);
      }
      return ApiResponse.success(res, 'Request details loaded.', request);
    } catch (error) {
      next(error);
    }
  }

  async principalEdit(req, res, next) {
    try {
      const ip = req.headers['x-forwarded-for'] || req.ip || '127.0.0.1';
      const request = await requestService.principalEdit(req.user, req.params.id, req.body, ip);
      return ApiResponse.success(res, 'Petty cash request updated by Principal.', request);
    } catch (error) {
      next(error);
    }
  }

  async principalReview(req, res, next) {
    try {
      const ip = req.headers['x-forwarded-for'] || req.ip || '127.0.0.1';
      const request = await requestService.principalReview(req.user, req.params.id, req.body, ip);
      return ApiResponse.success(res, 'Principal review recorded.', request);
    } catch (error) {
      next(error);
    }
  }

  async financeEdit(req, res, next) {
    try {
      const ip = req.headers['x-forwarded-for'] || req.ip || '127.0.0.1';
      const request = await requestService.financeEdit(req.user, req.params.id, req.body, ip);
      return ApiResponse.success(res, 'Approved amount updated by Finance.', request);
    } catch (error) {
      next(error);
    }
  }

  async financeReview(req, res, next) {
    try {
      const ip = req.headers['x-forwarded-for'] || req.ip || '127.0.0.1';
      const request = await requestService.financeReview(req.user, req.params.id, req.body, ip);
      return ApiResponse.success(res, 'Finance review recorded.', request);
    } catch (error) {
      next(error);
    }
  }

  async respondClarification(req, res, next) {
    try {
      const ip = req.headers['x-forwarded-for'] || req.ip || '127.0.0.1';
      const request = await requestService.respondClarification(
        req.user,
        req.params.id,
        req.body,
        ip
      );
      return ApiResponse.success(res, 'Clarification answer submitted.', request);
    } catch (error) {
      next(error);
    }
  }

  async issueCheque(req, res, next) {
    try {
      const ip = req.headers['x-forwarded-for'] || req.ip || '127.0.0.1';
      const result = await requestService.issueCheque(req.user, req.params.id, req.body, ip);
      return ApiResponse.success(res, 'Cheque issued and staff wallet credited.', result);
    } catch (error) {
      next(error);
    }
  }

  async creditWallet(req, res, next) {
    try {
      const ip = req.headers['x-forwarded-for'] || req.ip || '127.0.0.1';
      const result = await requestService.creditWallet(req.user, req.params.id, ip);
      return ApiResponse.success(res, 'Cheque cleared and user wallet credited.', result);
    } catch (error) {
      next(error);
    }
  }

  async settleExpense(req, res, next) {
    try {
      const ip = req.headers['x-forwarded-for'] || req.ip || '127.0.0.1';
      const result = await requestService.settleExpense(req.user.id, req.params.id, req.body, ip);
      return ApiResponse.success(res, 'Expense settled successfully.', result);
    } catch (error) {
      next(error);
    }
  }
}

export default new RequestController();
