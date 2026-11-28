import { Router } from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Alumni from '../models/Alumni.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

router.post('/admins', requireAdmin, async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) return res.status(400).json({ message: 'Enter a name between 2 and 80 characters.' });
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.length > 254) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (typeof password !== 'string' || password.length < 10 || password.length > 128 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) return res.status(400).json({ message: 'Password must be 10–128 characters and include uppercase, lowercase, and a number.' });
    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) return res.status(409).json({ message: 'An account with this email already exists.' });
    const user = await User.create({ name: name.trim(), email: normalizedEmail, passwordHash: await bcrypt.hash(password, 12), role: 'admin', verificationStatus: 'not_required' });
    res.status(201).json({ user: { id: user.id, name: user.name, email: user.email, role: user.role }, message: 'Administrator account created.' });
  } catch (error) { next(error); }
});

router.get('/pending-alumni', requireAdmin, async (_req, res, next) => {
  try {
    const users = await User.find({ role: 'alumni', verificationStatus: 'pending' })
      .select('name email institution enrollmentNumber graduationYear department company jobTitle createdAt')
      .sort({ createdAt: 1 }).limit(200).lean();
    res.json(users);
  } catch (error) { next(error); }
});

router.patch('/:id/verification', requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid alumni account.' });
    const { decision, note = '' } = req.body;
    if (!['verified', 'rejected'].includes(decision)) return res.status(400).json({ message: 'Choose approve or reject.' });
    const user = await User.findOne({ _id: req.params.id, role: 'alumni' });
    if (!user) return res.status(404).json({ message: 'Alumni account not found.' });
    user.verificationStatus = decision;
    user.verificationNote = String(note).trim().slice(0, 300);
    user.verifiedAt = decision === 'verified' ? new Date() : null;
    user.verifiedBy = req.user.id;
    await user.save();
    await Alumni.findOneAndUpdate({ email: user.email }, {
      $set: {
        name: user.name, role: user.jobTitle || 'Alumni', company: user.company,
        graduationYear: user.graduationYear, institution: user.institution,
        department: user.department || 'Other', location: user.location,
        status: decision === 'verified' ? 'Connected' : 'Pending',
      },
      $setOnInsert: { email: user.email, recordOrigin: 'manual' },
    }, { upsert: true, new: true, runValidators: true });
    res.json({ id: user.id, verificationStatus: user.verificationStatus, verificationNote: user.verificationNote });
  } catch (error) { next(error); }
});

export default router;
