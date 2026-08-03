import Redis from 'ioredis';
import env from '../config/env.js';
import logger from '../utils/logger.js';

class CacheService {
  constructor() {
    this.redis = null;
    this.enabled = false;

    try {
      this.redis = new Redis({
        host: env.REDIS_HOST,
        port: env.REDIS_PORT,
        password: env.REDIS_PASSWORD || undefined,
        retryStrategy(times) {
          if (times > 3) return null; // stop retrying after 3 attempts
          return Math.min(times * 200, 1000);
        },
      });

      this.redis.on('connect', () => {
        this.enabled = true;
        logger.info('⚡ Redis Cache Service connected successfully.');
      });

      this.redis.on('error', (err) => {
        this.enabled = false;
        logger.warn('⚠️ Redis Cache error (running in bypass mode):', err.message);
      });
    } catch (err) {
      logger.warn('⚠️ Could not initialize Redis client, running in bypass mode.');
    }
  }

  async get(key) {
    if (!this.enabled || !this.redis) return null;
    try {
      const data = await this.redis.get(key);
      return data ? JSON.parse(data) : null;
    } catch (err) {
      logger.error(`Cache get error for key ${key}:`, err.message);
      return null;
    }
  }

  async set(key, value, ttlSeconds = 300) {
    if (!this.enabled || !this.redis) return;
    try {
      await this.redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (err) {
      logger.error(`Cache set error for key ${key}:`, err.message);
    }
  }

  async invalidatePattern(pattern) {
    if (!this.enabled || !this.redis) return;
    try {
      const keys = await this.redis.keys(pattern);
      if (keys && keys.length > 0) {
        await this.redis.del(...keys);
        logger.info(`⚡ Cache invalidated for keys matching pattern: ${pattern}`);
      }
    } catch (err) {
      logger.error(`Cache invalidation error for pattern ${pattern}:`, err.message);
    }
  }
}

export default new CacheService();
