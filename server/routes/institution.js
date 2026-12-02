import { Router } from 'express';
import { Institution, settings } from '../models/Institution.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
const router = Router();
router.get('/', async (_req, res, next) => {
  try { res.json(await settings()); } catch (error) { next(error); }
});
router.put('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { name, logo, contactEmail, contactPhone, departments, programs, batches, studentReview, alumniEnrollment } = req.body;
    const validList = list => Array.isArray(list) && list.length <= 150 && list.every(v => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 80) && new Set(list.map(v => v.trim().toLowerCase())).size === list.length;
    if (![name, logo, contactEmail, contactPhone].every(v => typeof v === 'string') ||
      (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) ||
      !validList(departments) || !departments.length || !validList(programs) || !Array.isArray(batches) ||
      batches.length > 151 || !batches.every(n => Number.isInteger(n) && n >= 1950 && n <= 2100) ||
      typeof studentReview !== 'boolean' || typeof alumniEnrollment !== 'boolean') return res.status(400).json({ message: 'Check the academic lists, contact details and verification options.' });
    if (logo && (!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(logo) || logo.length > 28000)) return res.status(400).json({ message: 'Choose a PNG logo smaller than 20 KB.' });
    const update = { name, logo, contactEmail, contactPhone, departments: departments.map(v=>v.trim()), programs: programs.map(v=>v.trim()), batches: [...new Set(batches)].sort(), studentReview, alumniEnrollment };
    res.json(await Institution.findByIdAndUpdate('institution', { $set: update }, { upsert: true, new: true, runValidators: true }));
  } catch (error) { next(error); }
});
export default router;
