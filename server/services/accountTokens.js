import { createHash, randomBytes } from 'node:crypto';
import { clientOrigin } from '../config/settings.js';
import User from '../models/User.js';

export const digestToken = (token) => createHash('sha256').update(token).digest('hex');
export const validToken = (token) => typeof token === 'string' && /^[a-f0-9]{64}$/.test(token);
const purposes = {
  reset: { minutes: 30, path: '/reset-password', subject: 'Reset your Alumni Portal password' },
  verify: { minutes: 1440, path: '/verify-email', subject: 'Verify your Alumni Portal email' },
};

export async function sendAccountLink(mail, user, purpose) {
  const { minutes, path, subject } = purposes[purpose];
  const token = randomBytes(32).toString('hex');
  const field = purpose === 'reset' ? 'passwordReset' : 'emailVerification';
  const digest = digestToken(token);
  const updated = await User.updateOne(
    { _id: user.id, sessionVersion: user.sessionVersion || 0 },
    { $set: { [field]: { digest, expiresAt: new Date(Date.now() + minutes * 60000) } } },
  );
  if (!updated.matchedCount) return;
  const link = new URL(path, clientOrigin);
  link.hash = new URLSearchParams({ token }).toString();
  try {
    await mail.send({ to: user.email, subject, text: `${subject}\n\n${link}\n\nThis link expires in ${minutes} minutes. If you did not request it, you can ignore this email.` });
  } catch (error) {
    await User.updateOne({ _id: user.id, [`${field}.digest`]: digest }, { $unset: { [field]: 1 } });
    throw error;
  }
}
