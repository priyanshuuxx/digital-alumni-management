import nodemailer from 'nodemailer';

export function createMailService() {
  if (!process.env.SMTP_HOST || !process.env.MAIL_FROM) return null;
  if (!['127.0.0.1','localhost','::1'].includes(process.env.SMTP_HOST)) throw new Error('Configure a local SMTP test inbox.');
  if (Boolean(process.env.SMTP_USER) !== Boolean(process.env.SMTP_PASSWORD)) {
    throw new Error('Set both SMTP_USER and SMTP_PASSWORD when using authenticated SMTP.');
  }
  const secure = process.env.SMTP_SECURE === 'true';
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || (secure ? 465 : 587)),
    secure,
    requireTLS: !secure && process.env.NODE_ENV === 'production',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
  });
  return { send: (message) => transport.sendMail({ from: process.env.MAIL_FROM, ...message }) };
}
