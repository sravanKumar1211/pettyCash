import admin from 'firebase-admin';
import env from './env.js';
import logger from '../utils/logger.js';

let firebaseAdminApp = null;
let isFirebaseInitialized = false;

try {
  if (env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) {
    firebaseAdminApp = admin.initializeApp({
      credential: admin.credential.cert({
        projectId: env.FIREBASE_PROJECT_ID,
        clientEmail: env.FIREBASE_CLIENT_EMAIL,
        privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }),
    });
    isFirebaseInitialized = true;
    logger.info('🔥 Firebase Admin SDK initialized with cert credentials.');
  } else if (env.FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || 'petty-cash-60a48') {
    const projectId = env.FIREBASE_PROJECT_ID || 'petty-cash-60a48';
    firebaseAdminApp = admin.initializeApp({
      projectId,
    });
    isFirebaseInitialized = true;
    logger.info(`🔥 Firebase Admin SDK initialized for project ID: ${projectId}.`);
  } else {
    logger.warn('⚠️ Firebase credentials missing. Firebase Admin running in mock mode.');
  }
} catch (error) {
  if (admin.apps.length > 0) {
    firebaseAdminApp = admin.app();
    isFirebaseInitialized = true;
    logger.info('🔥 Firebase Admin SDK attached to existing app instance.');
  } else {
    logger.error('❌ Failed to initialize Firebase Admin SDK:', error);
  }
}

export { firebaseAdminApp, isFirebaseInitialized };
export default admin;
