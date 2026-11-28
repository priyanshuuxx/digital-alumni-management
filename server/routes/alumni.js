import { Router } from 'express';
import Alumni from '../models/Alumni.js';
import User from '../models/User.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();
const editableFields = ['name', 'email', 'role', 'company', 'graduationYear', 'cohort', 'institution', 'location', 'avatar', 'status', 'bio', 'skills', 'openToMentoring', 'openToWork'];
const editableData = (body) => Object.fromEntries(editableFields.filter((key) => key in body).map((key) => [key, body[key]]));

router.get('/', async (req, res, next) => {
  try {
    const { search = '', year, department, status } = req.query;
    const filter = {};
    const safeSearch = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 100);
    if (safeSearch) filter.$or = [
      { name: { $regex: safeSearch, $options: 'i' } },
      { email: { $regex: safeSearch, $options: 'i' } },
      { company: { $regex: safeSearch, $options: 'i' } },
      { role: { $regex: safeSearch, $options: 'i' } },
      { institution: { $regex: safeSearch, $options: 'i' } },
      { cohort: { $regex: safeSearch, $options: 'i' } },
    ];
    if (year) filter.graduationYear = Number(year);
    if (department) filter.department = department;
    if (status) filter.status = status;
    const people = await Alumni.find(filter).sort({ name: 1 }).limit(1000);
    const emails = people.map((person) => person.email).filter(Boolean);
    const accounts = emails.length ? await User.find({ role: 'alumni', email: { $in: emails } }).select('_id email lastSeen verificationStatus') : [];
    const accountsByEmail = new Map(accounts.filter((account) => !['pending', 'rejected'].includes(account.verificationStatus)).map((account) => [account.email, account]));
    const onlineCutoff = Date.now() - 2 * 60 * 1000;
    res.json(people.map((person) => {
      const account = accountsByEmail.get(person.email);
      return { ...person.toObject(), userId: account?.id || null, isOnline: Boolean(account?.lastSeen && account.lastSeen.getTime() >= onlineCutoff) };
    }));
  } catch (error) { next(error); }
});

router.delete('/sample-data', requireAdmin, async (_req, res, next) => {
  try {
    const result = await Alumni.deleteMany({ recordOrigin: 'sample' });
    res.json({ deleted: result.deletedCount, message: 'Illustrative sample alumni records removed.' });
  } catch (error) { next(error); }
});

router.post('/import', requireAdmin, async (req, res, next) => {
  try {
    if (!Array.isArray(req.body.records) || req.body.records.length === 0) return res.status(400).json({ message: 'Choose a CSV with alumni records to import.' });
    if (req.body.records.length > 500) return res.status(413).json({ message: 'Import up to 500 records at a time.' });
    const imported = []; const errors = [];
    for (const [index, source] of req.body.records.entries()) {
      const record = editableData(source || {});
      record.recordOrigin = 'import';
      if (!record.name || !record.email || !record.graduationYear) { errors.push({ row: index + 2, message: 'Name, email, and graduation year are required.' }); continue; }
      try { imported.push(await Alumni.create(record)); }
      catch (error) { errors.push({ row: index + 2, message: error.code === 11000 ? 'Email already exists.' : error.name === 'ValidationError' ? 'One or more profile fields are invalid.' : 'Could not save this row.' }); }
    }
    res.status(201).json({ imported: imported.length, skipped: errors.length, errors: errors.slice(0, 30) });
  } catch (error) { next(error); }
});

router.get('/saved', async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('savedAlumni').lean();
    const savedRows = await Alumni.find({ _id: { $in: user?.savedAlumni || [] } }).select('_id').lean();
    res.json(savedRows.map((person) => String(person._id)));
  } catch (error) { next(error); }
});

router.post('/:id/save', async (req, res, next) => {
  try {
    const person = await Alumni.findById(req.params.id).select('_id');
    if (!person) return res.status(404).json({ message: 'Alumni profile not found.' });
    const user = await User.findById(req.user.id).select('savedAlumni');
    if (!user) return res.status(404).json({ message: 'Member account not found.' });
    const alreadySaved = user.savedAlumni.some((id) => String(id) === String(person._id));
    if (alreadySaved) user.savedAlumni.pull(person._id);
    else user.savedAlumni.addToSet(person._id);
    await user.save();
    res.json({ saved: !alreadySaved });
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const person = await Alumni.findById(req.params.id);
    if (!person) return res.status(404).json({ message: 'Alumni record not found' });
    res.json(person);
  } catch (error) { next(error); }
});

router.post('/', requireAdmin, async (req, res, next) => {
  try { res.status(201).json(await Alumni.create(editableData(req.body))); }
  catch (error) { next(error); }
});

router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const person = await Alumni.findByIdAndUpdate(req.params.id, editableData(req.body), { new: true, runValidators: true });
    if (!person) return res.status(404).json({ message: 'Alumni record not found' });
    res.json(person);
  } catch (error) { next(error); }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const person = await Alumni.findByIdAndDelete(req.params.id);
    if (!person) return res.status(404).json({ message: 'Alumni record not found' });
    res.json({ message: 'Alumni record deleted' });
  } catch (error) { next(error); }
});

export default router;
