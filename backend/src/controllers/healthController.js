import sequelize from '../config/db.js';
import cacheService from '../services/cacheService.js';
import ApiResponse from '../utils/apiResponse.js';

class HealthController {
  async check(req, res, next) {
    try {
      let dbStatus = 'healthy';
      try {
        await sequelize.authenticate();
      } catch (err) {
        dbStatus = `unhealthy: ${err.message}`;
      }

      const memoryUsage = process.memoryUsage();

      const diagnostics = {
        status: 'UP',
        timestamp: new Date().toISOString(),
        uptime: `${Math.floor(process.uptime())} seconds`,
        database: dbStatus,
        cache: cacheService.enabled ? 'connected' : 'bypass/disabled',
        memory: {
          rss: `${(memoryUsage.rss / 1024 / 1024).toFixed(2)} MB`,
          heapTotal: `${(memoryUsage.heapTotal / 1024 / 1024).toFixed(2)} MB`,
          heapUsed: `${(memoryUsage.heapUsed / 1024 / 1024).toFixed(2)} MB`,
        },
      };

      return ApiResponse.success(res, 'System operational.', diagnostics);
    } catch (error) {
      next(error);
    }
  }
}

export default new HealthController();
