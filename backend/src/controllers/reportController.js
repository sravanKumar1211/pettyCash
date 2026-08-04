import reportService from '../services/reportService.js';
import exportService from '../services/exportService.js';
import ApiResponse from '../utils/apiResponse.js';

class ReportController {
  async getReport(req, res, next) {
    try {
      const { reportType } = req.params;
      const report = await reportService.getReport(reportType, req.query);
      return ApiResponse.success(res, `${reportType} report loaded.`, report);
    } catch (error) {
      next(error);
    }
  }

  async exportReport(req, res, next) {
    try {
      const { reportType } = req.params;
      const { format = 'csv' } = req.query;

      const report = await reportService.getReport(reportType, req.query);

      if (format.toLowerCase() === 'pdf') {
        return exportService.generatePDF(report, res, req.user, req.query);
      } else if (format.toLowerCase() === 'excel' || format.toLowerCase() === 'xlsx') {
        return exportService.generateExcel(report, res, req.user, req.query);
      } else {
        return exportService.generateCSV(report, res);
      }
    } catch (error) {
      next(error);
    }
  }
}

export default new ReportController();
