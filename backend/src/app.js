import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import path from 'path';
import { fileURLToPath } from 'url';

import env from './config/env.js';
import logger from './utils/logger.js';
import initializeDatabase from './config/dbInit.js';
import swaggerSpec from './config/swagger.js';
import sequelize from './config/db.js';

// Import routes
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import requestRoutes from './routes/requestRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import expenseRoutes from './routes/expenseRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import healthRoutes from './routes/healthRoutes.js';

// Import Middlewares
import errorHandler from './middlewares/errorHandler.js';
import { apiLimiter } from './middlewares/rateLimiter.js';
import ApiResponse from './utils/apiResponse.js';

// Boot background consumers & 4-working-day expiry cron
import './workers/emailWorker.js';
import './workers/notificationWorker.js';
import './workers/financeExpiryWorker.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Log requests using winston via morgan stream
const morganMiddleware = morgan(
  ':method :url :status :res[content-length] - :response-time ms',
  {
    stream: {
      write: (message) => logger.info(message.trim()),
    },
  }
);
app.use(morganMiddleware);

// Security & utility middlewares
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({
  origin: env.CLIENT_URL,
  credentials: true,
}));
app.use(compression());
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static uploads directory for document/receipt fallback files
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Apply rate limiting to all requests
app.use('/api', apiLimiter);

// Swagger Documentation Route
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// API Routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/admin', adminRoutes);

// Fallback for 404
app.use((req, res) => {
  return ApiResponse.error(res, 'Requested resource not found', null, 404);
});

// Global Error Handler
app.use(errorHandler);

// Boot server
const PORT = env.PORT;
let server;

const boot = async () => {
  try {
    await initializeDatabase();
    server = app.listen(PORT, () => {
      logger.info(`🚀 Server running in ${env.NODE_ENV} mode on port ${PORT}`);
      logger.info(`📖 Swagger documentation available at http://localhost:${PORT}/api/docs`);
    });
  } catch (error) {
    logger.error('❌ Failed to boot application:', error);
    process.exit(1);
  }
};

boot();

// Graceful Shutdown Handlers
const handleShutdown = async (signal) => {
  logger.info(`🛑 ${signal} received. Commencing graceful shutdown...`);
  if (server) {
    server.close(async () => {
      logger.info('HTTP server closed.');
      try {
        await sequelize.close();
        logger.info('Database connection pool closed.');
      } catch (err) {
        logger.error('Error closing database connections:', err);
      }
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
};

process.on('SIGINT', () => handleShutdown('SIGINT'));
process.on('SIGTERM', () => handleShutdown('SIGTERM'));
