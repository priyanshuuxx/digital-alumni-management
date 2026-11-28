import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import alumniRoutes from './routes/alumni.js';
import authRoutes from './routes/auth.js';
import eventRoutes from './routes/events.js';
import mentorshipRoutes from './routes/mentorship.js';
import analyticsRoutes from './routes/analytics.js';
import notificationRoutes from './routes/notifications.js';
import opportunityRoutes from './routes/opportunities.js';
import conversationRoutes from './routes/conversations.js';
import userRoutes from './routes/users.js';
import dashboardRoutes from './routes/dashboard.js';
import careerRoutes from './routes/career.js';
import referralRoutes from './routes/referrals.js';
import Opportunity from './models/Opportunity.js';
import { databaseReady, requireAuth } from './middleware/auth.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '32kb' }));
app.use(cookieParser());
const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
app.use('/api', (req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && req.get('origin') && req.get('origin') !== allowedOrigin) return res.status(403).json({ message: 'Request origin is not allowed.' });
  next();
});
app.get('/api/health', (_req, res) => res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));
app.get('/api/public/opportunities', async (_req, res, next) => {
  try {
    const rows = await Opportunity.find({ recordOrigin: 'curated', type: 'job', expiresAt: { $gte: new Date() } })
      .select('title company description location workMode employmentType link sourceName sourceCheckedAt expiresAt')
      .sort({ sourceCheckedAt: -1, createdAt: -1 }).limit(6).lean();
    res.set('Cache-Control', 'public, max-age=300').json(rows);
  } catch (error) { next(error); }
});
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Too many attempts. Please wait a few minutes and try again.' } });
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/alumni', databaseReady, requireAuth, alumniRoutes);
app.use('/api/events', databaseReady, requireAuth, eventRoutes);
app.use('/api/mentorship', databaseReady, requireAuth, mentorshipRoutes);
app.use('/api/analytics', databaseReady, requireAuth, analyticsRoutes);
app.use('/api/notifications', databaseReady, requireAuth, notificationRoutes);
app.use('/api/opportunities', databaseReady, requireAuth, opportunityRoutes);
app.use('/api/conversations', databaseReady, requireAuth, conversationRoutes);
app.use('/api/users', databaseReady, requireAuth, userRoutes);
app.use('/api/dashboard', databaseReady, requireAuth, dashboardRoutes);
app.use('/api/career', databaseReady, requireAuth, careerRoutes);
app.use('/api/referrals', databaseReady, requireAuth, referralRoutes);
app.use((error, _req, res, _next) => {
  const duplicate = error.code === 11000;
  if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid record identifier.' });
  const validation = error.name === 'ValidationError';
  if (!duplicate && !validation) console.error(error);
  res.status(duplicate ? 409 : validation ? 400 : 500).json({ message: duplicate ? 'A record with this email already exists.' : validation ? error.message : 'Something went wrong.' });
});

const port = process.env.PORT || 5002;
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) throw new Error('JWT_SECRET is required in production.');
if (process.env.MONGODB_URI) {
  mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 }).then(() => console.log('MongoDB connected')).catch((error) => console.error('MongoDB connection error:', error.message));
} else console.warn('MONGODB_URI is not set. API will start, but database requests require MongoDB.');

app.listen(port, () => console.log(`Alumni API listening on http://localhost:${port}`));
