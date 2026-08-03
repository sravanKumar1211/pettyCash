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

    if (
      process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME
    ) {
      try {
        const endpoint = `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
        this.s3Client = new S3Client({
          region: 'auto',
          endpoint,
          credentials: {
            accessKeyId: process.env.R2_ACCESS_KEY_ID,
            secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
          },
        });
        this.useR2 = true;
        this.bucketName = process.env.R2_BUCKET_NAME;
        this.publicDomain = process.env.R2_PUBLIC_DOMAIN || endpoint;
        logger.info('☁️ Cloudflare R2 S3 storage client initialized successfully.');
      } catch (err) {
        logger.error('❌ Failed to initialize Cloudflare R2 client:', err);
      }
    } else {
      logger.warn('⚠️ Cloudflare R2 credentials not configured. Running storage in local disk mode.');
    }
  }

  async uploadFile(file) {
    if (!file) return null;

    const fileExtension = path.extname(file.originalname);
    const filename = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}${fileExtension}`;

    if (this.useR2) {
      try {
        const command = new PutObjectCommand({
          Bucket: this.bucketName,
          Key: filename,
          Body: file.buffer,
          ContentType: file.mimetype,
        });

        await this.s3Client.send(command);
        const publicUrl = `${this.publicDomain}/${filename}`;
        logger.info(`☁️ Uploaded file to Cloudflare R2: ${publicUrl}`);
        return publicUrl;
      } catch (error) {
        logger.error('❌ Error uploading to Cloudflare R2, falling back to disk:', error);
      }
    }

    // Fallback to local disk
    const destPath = path.join(uploadsDir, filename);
    if (file.buffer) {
      fs.writeFileSync(destPath, file.buffer);
    } else if (file.path) {
      fs.copyFileSync(file.path, destPath);
    }
    logger.info(`💾 Saved file to local storage: /uploads/${filename}`);
    return `/uploads/${filename}`;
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
