import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Alumni from '../models/Alumni.js';
import { databaseReady, requireAuth } from '../middleware/auth.js';

const router = Router();
const safeUser = (user) => ({
  id: user.id, name: user.name, email: user.email, role: user.role,
  graduationYear: user.graduationYear, department: user.department,
  institution: user.institution, verificationStatus: user.role === 'alumni' && ['not_required', undefined, null].includes(user.verificationStatus) ? 'verified' : (user.verificationStatus || 'not_required'), verificationNote: user.verificationNote,
  company: user.company, jobTitle: user.jobTitle, employmentSector: user.employmentSector, location: user.location,
  bio: user.bio, skills: user.skills, careerInterests: user.careerInterests, careerJourney: user.careerJourney, openToMentoring: user.openToMentoring,
  openToWork: user.openToWork,
});
const cookieOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 * 1000 });
const signSession = (user) => jwt.sign({ sub: user.id, ver: user.sessionVersion || 0 }, process.env.JWT_SECRET || 'local-development-only-change-me', { expiresIn: '7d' });

router.post('/register', (req, res, next) => {
  if (req.body?.role === 'admin') return res.status(403).json({ message: 'Admin accounts cannot be created through public registration. Ask an existing administrator to provision the account.' });
  next();
}, databaseReady, async (req, res, next) => {
  try {
    const { name, email, password, graduationYear, department, role: requestedRole = 'student', company = '', jobTitle = '', location = '', institution = '', enrollmentNumber = '' } = req.body;
    if (requestedRole === 'admin') return res.status(403).json({ message: 'Admin accounts cannot be created through public registration. Ask an existing administrator to provision the account.' });
    if (!['student', 'alumni'].includes(requestedRole)) return res.status(400).json({ message: 'Choose a student or alumni account.' });
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) return res.status(400).json({ message: 'Enter a name between 2 and 80 characters.' });
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.length > 254) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (typeof password !== 'string' || password.length < 10 || password.length > 128 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) return res.status(400).json({ message: 'Password must be 10–128 characters and include uppercase, lowercase, and a number.' });
    const year = Number(graduationYear);
    const currentYear = new Date().getFullYear();
    if (typeof department !== 'string' || department.trim().length < 2) return res.status(400).json({ message: 'Choose your department.' });
    if (typeof enrollmentNumber !== 'string' || enrollmentNumber.trim().length < 2) return res.status(400).json({ message: 'Enter your enrollment number.' });
    if (!Number.isInteger(year) || (requestedRole === 'student' ? year < currentYear || year > currentYear + 10 : year < 1950 || year > currentYear)) return res.status(400).json({ message: requestedRole === 'student' ? 'Enter a valid expected graduation year.' : 'Enter a valid graduation year.' });
    if (requestedRole === 'alumni' && (typeof institution !== 'string' || institution.trim().length < 2)) return res.status(400).json({ message: 'Enter the institution where you graduated.' });
    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) return res.status(409).json({ message: 'An account with this email already exists.' });
    const user = await User.create({
      name: name.trim(), email: normalizedEmail, passwordHash: await bcrypt.hash(password, 12),
      role: requestedRole,
      graduationYear: graduationYear ? Number(graduationYear) : undefined,
      institution: typeof institution === 'string' ? institution.trim().slice(0, 160) : '',
      enrollmentNumber: typeof enrollmentNumber === 'string' ? enrollmentNumber.trim().slice(0, 80) : '',
      verificationStatus: requestedRole === 'alumni' ? 'pending' : 'not_required',
      department: typeof department === 'string' ? department.trim().slice(0, 80) : '',
      company: typeof company === 'string' ? company.trim().slice(0, 120) : '',
      jobTitle: typeof jobTitle === 'string' ? jobTitle.trim().slice(0, 120) : '',
      location: typeof location === 'string' ? location.trim().slice(0, 120) : '',
    });
    if (user.role === 'alumni') await Alumni.findOneAndUpdate({ email: user.email }, {
      $set: { name: user.name, role: user.jobTitle || 'Alumni', company: user.company, graduationYear: user.graduationYear || new Date().getFullYear(), institution: user.institution, department: user.department || 'Other', location: user.location, status: 'Pending' },
      $setOnInsert: { email: user.email, recordOrigin: 'manual' },
    }, { upsert: true, new: true, runValidators: true });
    res.cookie('alumni_session', signSession(user), cookieOptions()).status(201).json({ user: safeUser(user) });
  } catch (error) { next(error); }
});

router.post('/login', databaseReady, async (req, res, next) => {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ message: 'Email or password is incorrect.' });
    if (req.body.role && user.role !== req.body.role) return res.status(403).json({ message: `This account is registered as ${user.role}. Choose that account type to sign in.` });
    res.cookie('alumni_session', signSession(user), cookieOptions()).json({ user: safeUser(user) });
  } catch (error) { next(error); }
});

router.post('/logout', (_req, res) => { res.clearCookie('alumni_session', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' }); res.json({ message: 'Signed out.' }); });
router.get('/me', databaseReady, requireAuth, (req, res) => res.json({ user: safeUser(req.user) }));

router.post('/presence', databaseReady, requireAuth, async (req, res, next) => {
  try {
    req.user.lastSeen = new Date();
    await req.user.save();
    res.json({ ok: true });
  } catch (error) { next(error); }
});

router.patch('/me', databaseReady, requireAuth, async (req, res, next) => {
  try {
    const allowed = ['name', 'graduationYear', 'department', 'company', 'jobTitle', 'employmentSector', 'location', 'bio', 'skills', 'careerInterests', 'careerJourney', 'openToMentoring', 'openToWork'];
    if (req.user.role === 'alumni' && ['pending', 'rejected'].includes(req.user.verificationStatus) && (req.body.openToMentoring === true || req.body.openToWork === true)) return res.status(403).json({ message: 'Your alumni profile must be verified before enabling these features.' });
    if ('careerJourney' in req.body && req.user.role !== 'alumni') return res.status(403).json({ message: 'Only alumni can publish a career journey.' });
    if ('careerJourney' in req.body && (!Array.isArray(req.body.careerJourney) || req.body.careerJourney.length > 12 || req.body.careerJourney.some((step) => !Number.isInteger(Number(step.year)) || Number(step.year) < 1950 || Number(step.year) > new Date().getFullYear() + 1 || typeof step.title !== 'string' || step.title.trim().length < 2))) return res.status(400).json({ message: 'Career journey steps need a valid year and role title (up to 12 steps).' });
    for (const key of allowed) if (key in req.body) {
      if (key === 'skills' || key === 'careerInterests') req.user[key] = Array.isArray(req.body[key]) ? req.body[key].slice(0, 20).map((value) => String(value).trim().slice(0, 60)).filter(Boolean) : [];
      else if (key === 'careerJourney') req.user[key] = req.body[key].slice(0, 12).map((step) => ({ year: Number(step.year), title: step.title.trim().slice(0, 120), company: String(step.company || '').trim().slice(0, 120), description: String(step.description || '').trim().slice(0, 300), skills: Array.isArray(step.skills) ? step.skills.slice(0, 12).map((value) => String(value).trim().slice(0, 40)).filter(Boolean) : [] }));
      else req.user[key] = req.body[key];
    }
    await req.user.save();
    if (req.user.role === 'alumni') await Alumni.findOneAndUpdate({ email: req.user.email }, {
      $set: { name: req.user.name, role: req.user.jobTitle || 'Alumni', company: req.user.company, graduationYear: req.user.graduationYear || new Date().getFullYear(), department: req.user.department || 'Other', location: req.user.location, bio: req.user.bio, skills: req.user.skills, openToMentoring: req.user.openToMentoring, openToWork: req.user.openToWork, status: 'Connected' },
      $setOnInsert: { email: req.user.email, recordOrigin: 'manual' },
    }, { upsert: true, new: true, runValidators: true });
    res.json({ user: safeUser(req.user) });
  } catch (error) { next(error); }
});

router.patch('/password', databaseReady, requireAuth, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id).select('+passwordHash');
    if (!currentPassword || !(await bcrypt.compare(currentPassword, user.passwordHash))) return res.status(400).json({ message: 'Current password is incorrect.' });
    if (typeof newPassword !== 'string' || newPassword.length < 10 || newPassword.length > 128 || !/[a-z]/.test(newPassword) || !/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) return res.status(400).json({ message: 'New password must be 10–128 characters and include uppercase, lowercase, and a number.' });
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.sessionVersion += 1;
    await user.save();
    res.cookie('alumni_session', signSession(user), cookieOptions()).json({ message: 'Password updated.' });
  } catch (error) { next(error); }
});

export default router;
