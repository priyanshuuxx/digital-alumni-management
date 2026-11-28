import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';

export function databaseReady(_req, res, next) {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ message: 'Database is not connected. Configure MONGODB_URI and restart the server.' });
  next();
}

export async function requireAuth(req, res, next) {
  const token = req.cookies?.alumni_session;
  if (!token) return res.status(401).json({ message: 'Please sign in to continue.' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'local-development-only-change-me');
    const user = await User.findById(payload.sub);
    if (!user || payload.ver !== (user.sessionVersion || 0)) return res.status(401).json({ message: 'Your session is no longer valid. Please sign in again.' });
    if (!user.lastSeen || Date.now() - user.lastSeen.getTime() > 30000) {
      user.lastSeen = new Date();
      await user.save();
    }
    req.user = user;
    next();
  } catch {
    res.clearCookie('alumni_session', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' });
    return res.status(401).json({ message: 'Your session expired. Please sign in again.' });
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Admin access is required for this action.' });
  next();
}
