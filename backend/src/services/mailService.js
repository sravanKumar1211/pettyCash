import nodemailer from 'nodemailer';
import dns from 'dns';
import env from '../config/env.js';
import logger from '../utils/logger.js';

class MailService {
  constructor() {
    this.transporter = null;
    this.initPromise = null;
    if (env.SMTP_HOST && env.SMTP_PORT) {
      this.initPromise = new Promise((resolve) => {
        dns.lookup(env.SMTP_HOST, { family: 4 }, (err, address) => {
          const host = err ? env.SMTP_HOST : address;
          this.transporter = nodemailer.createTransport({
            host,
            port: Number(env.SMTP_PORT),
            secure: Number(env.SMTP_PORT) === 465,
            requireTLS: true,
            servername: env.SMTP_HOST, // Crucial for TLS SNI validation against the original hostname
            name: 'localhost', // Bypasses local hostname lookup hangs
            auth:
              env.SMTP_USER && env.SMTP_PASS
                ? {
                    user: env.SMTP_USER,
                    pass: env.SMTP_PASS,
                  }
                : undefined,
            family: 4, // Force IPv4 to prevent queryA ETIMEOUT DNS issues on IPv6 configurations
            connectionTimeout: 10000,
            greetingTimeout: 10000,
            socketTimeout: 15000,
            tls: {
              rejectUnauthorized: false, // Prevent connection failures with local proxy/firewall SSL intercepts
            },
          });
          
          // Perform immediate test connection verification on boot
          this.transporter.verify((error) => {
            if (error) {
              logger.error('❌ SMTP initial transporter verification failed:', {
                code: error.code,
                command: error.command,
                message: error.message,
                response: error.response,
                responseCode: error.responseCode,
                stack: error.stack,
              });
            } else {
              logger.info('✅ SMTP Transporter initialized and verified successfully.');
            }
            resolve();
          });
        });
      });
    } else {
      logger.warn('⚠️ SMTP configurations missing or partial. MailService running in mock mode.');
    }
  }

  async sendMail({ to, subject, html, text }) {
    if (this.initPromise) {
      await this.initPromise;
    }
    if (this.transporter) {
      try {
        logger.info('⚡ Verifying SMTP connection before sending email...');
        await this.transporter.verify();
        logger.info('✅ SMTP Transport connection verified.');

        logger.info(`✉️ Sending email to: ${to}...`);
        const info = await this.transporter.sendMail({
          from: env.SMTP_FROM,
          to,
          subject,
          text,
          html,
        });
        logger.info(`✅ Email successfully sent to ${to}: ${info.messageId}`);
        return info;
      } catch (error) {
        logger.error(`❌ SMTP error sending email to ${to}:`, {
          code: error.code,
          command: error.command,
          message: error.message,
          response: error.response,
          responseCode: error.responseCode,
          stack: error.stack,
        });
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
