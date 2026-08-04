import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import env from '../config/env.js';
import logger from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure local uploads directory exists for fallback mode
const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

class StorageService {
  constructor() {
    this.useR2 = false;
    this.s3Client = null;
    logger.info('💾 Storage Service initialized in local disk mode.');
  }

  async uploadFile(file, folder = 'expenses') {
    if (!file) return null;

    const fileExtension = path.extname(file.originalname);
    const filename = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}${fileExtension}`;

    // Ensure the organized folder directory exists: uploads/expenses, uploads/receipts, uploads/profiles
    const destFolder = path.join(uploadsDir, folder);
    if (!fs.existsSync(destFolder)) {
      fs.mkdirSync(destFolder, { recursive: true });
    }

    const destPath = path.join(destFolder, filename);
    if (file.buffer) {
      fs.writeFileSync(destPath, file.buffer);
    } else if (file.path) {
      fs.copyFileSync(file.path, destPath);
    }
    logger.info(`💾 Saved file to local storage: /uploads/${folder}/${filename}`);
    
    // Return the proper server base URL so the frontend accesses http://server/uploads/...
    const port = env.PORT || 5000;
    return `http://localhost:${port}/uploads/${folder}/${filename}`;
  }
}

const storageService = new StorageService();

// Multer memory storage configuration for streaming to R2 / Local Disk
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file format. Only JPEG, PNG, WEBP, and PDF documents are allowed.'));
    }
  },
});

export default storageService;
