import nodemailer from 'nodemailer';
import env from '../config/env.js';
import logger from '../utils/logger.js';

class MailService {
  constructor() {
    this.transporter = null;
    if (env.SMTP_HOST && env.SMTP_PORT) {
      this.transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        auth:
          env.SMTP_USER && env.SMTP_PASS
            ? {
                user: env.SMTP_USER,
                pass: env.SMTP_PASS,
              }
            : undefined,
      });
      logger.info('📧 Nodemailer SMTP Transporter initialized.');
    } else {
      logger.warn('⚠️ SMTP configurations missing or partial. MailService running in mock mode.');
    }
  }

  async sendMail({ to, subject, html, text }) {
    if (this.transporter) {
      try {
        const info = await this.transporter.sendMail({
          from: env.SMTP_FROM,
          to,
          subject,
          text,
          html,
        });
        logger.info(`📧 Email sent to ${to}: ${info.messageId}`);
        return info;
      } catch (error) {
        logger.error(`❌ Error sending email to ${to}:`, error);
        throw error;
      }
    } else {
      logger.info(`✉️ [MOCK EMAIL] TO: ${to} | SUBJECT: ${subject} | TEXT: ${text || html}`);
      return { messageId: `mock-id-${Date.now()}` };
    }
  }

  async sendVerificationEmail(email, name, token) {
    const url = `${env.CLIENT_URL}/verify-email?token=${token}`;
    await this.sendMail({
      to: email,
      subject: 'Verify your Petty Cash Account',
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
          <h2>Welcome to Petty Cash Management System</h2>
          <p>Hello ${name},</p>
          <p>Please click the link below to verify your account:</p>
          <a href="${url}" style="background-color: #3338A0; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block; margin-top: 15px;">Verify Email</a>
        </div>
      `,
      text: `Hello ${name},\n\nPlease verify your account by visiting: ${url}`,
    });
  }

  async sendResetPasswordEmail(email, name, token) {
    const url = `${env.CLIENT_URL}/reset-password?token=${token}`;
    await this.sendMail({
      to: email,
      subject: 'Reset your Petty Cash Password',
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
          <h2>Password Reset Request</h2>
          <p>Hello ${name},</p>
          <p>Click the link below to reset your password:</p>
          <a href="${url}" style="background-color: #3338A0; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block; margin-top: 15px;">Reset Password</a>
        </div>
      `,
      text: `Hello ${name},\n\nReset your password by visiting: ${url}`,
    });
  }

  async sendEmailOtp(email, name, otp) {
    await this.sendMail({
      to: email,
      subject: 'Verify your email change - OTP',
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
          <h2>Email Verification OTP</h2>
          <p>Hello ${name},</p>
          <p>Your OTP code is: <strong>${otp}</strong> (Expires in 10 minutes).</p>
        </div>
      `,
      text: `Hello ${name},\n\nYour OTP is: ${otp}`,
    });
  }
}

export default new MailService();
