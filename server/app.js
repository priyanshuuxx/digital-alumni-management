import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import alumniRoutes from './routes/alumni.js';
import documentRoutes from './routes/documents.js';
import auditRoutes, {auditWrites} from './routes/audit.js';
import connectionRoutes from './routes/connections.js';
import institutionRoutes from './routes/institution.js';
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
import { databaseReady, requireAdmin, requireAuth } from './middleware/auth.js';

import { clientOrigin, clientPort } from './config/settings.js';
import { createMailService } from './services/mail.js';

export function createApp({ mail = createMailService() } = {}) {
  const app = express();
  app.locals.mail = mail;
  app.disable('x-powered-by');
  app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  const allowedOrigins = process.env.NODE_ENV === 'production'
    ? [clientOrigin]
    : [clientOrigin, `http://127.0.0.1:${clientPort}`];
  app.use(cors({ origin: allowedOrigins, credentials: true }));
  // CSV imports are parsed in the browser and sent as JSON. Keep a bounded,
  // application-wide limit large enough for the documented 500-row import.
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  const api = express.Router();
  app.use(['/api/v1', '/api'], api);
  api.use((req, res, next) => {
    const write = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
    const origin = req.get('origin');
    if (write && (origin ? !allowedOrigins.includes(origin) : req.get('sec-fetch-site') === 'cross-site')) {
      return res.status(403).json({ message: 'Request origin is not allowed.' });
    }
    next();
  });
  api.get('/health', (_req, res) => {
    const connected = mongoose.connection.readyState === 1;
    res.status(connected ? 200 : 503).json({ service: 'alumni-management', status: connected ? 'ok' : 'degraded', database: connected ? 'connected' : 'disconnected' });
  });
  api.get('/public/opportunities', async (_req, res, next) => {
    try {
      const rows = await Opportunity.find({ recordOrigin: 'curated', type: 'job', expiresAt: { $gte: new Date() } })
        .select('title company description location workMode employmentType link sourceName sourceCheckedAt expiresAt')
        .sort({ sourceCheckedAt: -1, createdAt: -1 }).limit(6).lean();
      res.set('Cache-Control', 'public, max-age=300').json(rows);
    } catch (error) { next(error); }
  });
  const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, message: { message: 'Too many attempts. Please wait a few minutes and try again.' } });
  api.use(['/auth/login', '/auth/register', '/auth/forgot-password', '/auth/reset-password', '/auth/email-verification'], authLimiter);
  api.use(auditWrites);
  api.use('/audit-logs', databaseReady, requireAuth, requireAdmin, auditRoutes);
  api.use('/institution', databaseReady, institutionRoutes);
  api.use('/auth', authRoutes);
  api.use('/alumni', databaseReady, requireAuth, alumniRoutes);
  api.use('/events', databaseReady, requireAuth, eventRoutes);
  api.use('/mentorship', databaseReady, requireAuth, mentorshipRoutes);
  api.use('/analytics', databaseReady, requireAuth, requireAdmin, analyticsRoutes);
  api.use('/notifications', databaseReady, requireAuth, notificationRoutes);
  api.use('/opportunities', databaseReady, requireAuth, opportunityRoutes);
  api.use('/documents', databaseReady, requireAuth, documentRoutes);
  api.use('/connections', databaseReady, requireAuth, connectionRoutes);
  api.use('/conversations', databaseReady, requireAuth, conversationRoutes);
  api.use('/users', databaseReady, requireAuth, userRoutes);
  api.use('/dashboard', databaseReady, requireAuth, dashboardRoutes);
  api.use('/career', databaseReady, requireAuth, careerRoutes);
  api.use('/referrals', databaseReady, requireAuth, referralRoutes);
  api.use((_req, res) => res.status(404).json({ message: 'API endpoint not found.' }));
  app.use((error, _req, res, _next) => {
    if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON request.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Request is too large.' });
    const duplicate = error.code === 11000;
    if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid record identifier.' });
    const validation = error.name === 'ValidationError';
    if (!duplicate && !validation) console.error('API request failed:', error.name, error.code || '');
    res.status(duplicate ? 409 : validation ? 400 : 500).json({ message: duplicate ? 'A record with this email already exists.' : validation ? error.message : 'Something went wrong.' });
  });
  return app;
}
