import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { jwtSecret, secureCookies } from '../config/settings.js';

export function databaseReady(_req, res, next) {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ message: 'Database is not connected. Configure MONGODB_URI and restart the server.' });
  next();
}

export async function requireAuth(req, res, next) {
  const token = req.cookies?.alumni_session;
  if (!token) return res.status(401).json({ message: 'Please sign in to continue.' });
  let payload;
  try {
    payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
  } catch {
    res.clearCookie('alumni_session', { httpOnly: true, sameSite: 'lax', secure: secureCookies, path: '/' });
    return res.status(401).json({ message: 'Your session expired. Please sign in again.' });
  }
  try {
    if (!mongoose.isObjectIdOrHexString(payload.sub)) return res.status(401).json({ message: 'Invalid session.' });
    const user = await User.findById(payload.sub);
    if (!user || payload.ver !== (user.sessionVersion || 0)) return res.status(401).json({ message: 'Your session is no longer valid. Please sign in again.' });
    if (!user.lastSeen || Date.now() - user.lastSeen.getTime() > 30000) {
      const seenAt = new Date();
      await User.updateOne({ _id: user.id, $or: [{ lastSeen: null }, { lastSeen: { $lte: new Date(seenAt.getTime() - 30000) } }] }, { $set: { lastSeen: seenAt } }, { timestamps: false });
    }
    res.set('Cache-Control', 'private, no-store');
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Admin access is required for this action.' });
  next();
}
