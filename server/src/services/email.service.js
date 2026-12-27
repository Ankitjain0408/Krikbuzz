import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let cachedTransporter = null;

const getTransporter = () => {
  if (cachedTransporter) return cachedTransporter;
  if (!env.smtp.host || !env.smtp.user || !env.smtp.pass) {
    return null;
  }

  cachedTransporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });

  return cachedTransporter;
};

/**
 * Sends a password reset email with a time-limited token link.
 * Falls back to structured server logging in local dev when SMTP is not configured.
 */
export const sendPasswordResetEmail = async ({ to, name, resetUrl }) => {
  const transporter = getTransporter();

  const subject = 'Krikbuzz Live — Password Reset Request';
  const text = [
    `Hi ${name},`,
    '',
    'We received a request to reset your Krikbuzz Live password.',
    `Reset your password using this link (valid for 15 minutes): ${resetUrl}`,
    '',
    'If you did not request this, you can safely ignore this email.',
  ].join('\n');

  const html = `
    <div style="font-family: sans-serif; max-width: 520px; margin: 0 auto; color: #0f172a;">
      <h2>Krikbuzz Live Password Reset</h2>
      <p>Hi ${name},</p>
      <p>Click the button below to reset your password. This link expires in <strong>15 minutes</strong>.</p>
      <p style="margin: 24px 0;">
        <a href="${resetUrl}" style="background: #059669; color: #fff; padding: 12px 20px; text-decoration: none; border-radius: 6px; font-weight: 600;">
          Reset Password
        </a>
      </p>
      <p style="font-size: 12px; color: #64748b;">If you didn't request this, ignore this email.</p>
    </div>
  `;

  if (!transporter) {
    console.info(`[EmailDevFallback] Password reset link for ${to}: ${resetUrl}`);
    return { delivered: false, fallback: true };
  }

  await transporter.sendMail({
    from: env.smtp.from,
    to,
    subject,
    text,
    html,
  });

  return { delivered: true, fallback: false };
};
