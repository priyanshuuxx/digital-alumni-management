import { Router } from 'express';
import Opportunity from '../models/Opportunity.js';

const router = Router();
const manager = (req) => req.user.role === 'admin' || (req.user.role === 'alumni' && !['pending', 'rejected'].includes(req.user.verificationStatus));

router.get('/', async (req, res, next) => {
  try {
    const filter = { expiresAt: { $gte: new Date() } };
    if (req.query.type === 'job' || req.query.type === 'office_visit') filter.type = req.query.type;
    const rows = await Opportunity.find(filter).populate('author', 'name role company jobTitle graduationYear').populate('applications.student', 'name email graduationYear department').sort({ createdAt: -1 }).limit(200);
    res.json(rows.map((item) => {
      const value = item.toObject();
      if (req.user.role === 'student') value.applications = value.applications.filter((application) => String(application.student?._id || application.student) === req.user.id);
      else if (req.user.role !== 'admin' && item.author && !item.author._id.equals(req.user.id)) value.applications = [];
      value.applicationCount = item.applications.length;
      return value;
    }));
  } catch (error) { next(error); }
});

router.get('/mine', async (req, res, next) => {
  try {
    if (req.user.role === 'student') {
      const rows = await Opportunity.find({ 'applications.student': req.user.id }).populate('author', 'name role company jobTitle').sort({ updatedAt: -1 });
      return res.json(rows.map((item) => ({ ...item.toObject(), applications: item.applications.filter((application) => String(application.student) === req.user.id) })));
    }
    res.json(await Opportunity.find({ author: req.user.id }).populate('applications.student', 'name email graduationYear department').sort({ createdAt: -1 }));
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    if (!manager(req)) return res.status(403).json({ message: 'Only alumni can share jobs and workplace visits.' });
    const { type, title, company, description, location, workMode, employmentType, date, capacity, link } = req.body;
    if (!['job', 'office_visit'].includes(type) || !title?.trim() || !company?.trim() || !description?.trim()) return res.status(400).json({ message: 'Add a title, organization, and description.' });
    if (type === 'office_visit' && (!date || new Date(date) <= new Date())) return res.status(400).json({ message: 'Choose a future date for the workplace visit.' });
    const opportunity = await Opportunity.create({ type, title, company, description, location, workMode: type === 'office_visit' ? 'On-site' : workMode, employmentType: type === 'office_visit' ? 'Visit' : employmentType, date: type === 'office_visit' ? date : undefined, capacity: Number(capacity) || 20, link, author: req.user.id, expiresAt: type === 'office_visit' ? new Date(date) : new Date(Date.now() + 90 * 86400000) });
    res.status(201).json(await opportunity.populate('author', 'name role company jobTitle graduationYear'));
  } catch (error) { next(error); }
});

router.post('/:id/apply', async (req, res, next) => {
  try {
    if (req.user.role !== 'student') return res.status(403).json({ message: 'Only student accounts can apply or reserve a visit.' });
    const opportunity = await Opportunity.findOne({ _id: req.params.id, expiresAt: { $gte: new Date() } });
    if (!opportunity) return res.status(404).json({ message: 'This opportunity is no longer available.' });
    if (opportunity.recordOrigin === 'curated') return res.status(400).json({ message: 'Apply through the employer’s official career page.' });
    const updated = await Opportunity.findOneAndUpdate({
      _id: opportunity.id,
      expiresAt: { $gte: new Date() },
      'applications.student': { $ne: req.user.id },
      $or: [{ type: 'job' }, { $expr: { $lt: [{ $size: '$applications' }, '$capacity'] } }],
    }, { $push: { applications: { student: req.user.id, message: String(req.body.message || '').trim().slice(0, 800) } } }, { new: true });
    if (!updated) return res.status(409).json({ message: 'You already responded or this visit reached capacity.' });
    res.status(201).json({ message: opportunity.type === 'job' ? 'Your application was submitted.' : 'Your place at the visit is requested.', application: updated.applications.at(-1) });
  } catch (error) { next(error); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const opportunity = await Opportunity.findById(req.params.id);
    if (!opportunity) return res.status(404).json({ message: 'Opportunity not found.' });
    if (req.user.role !== 'admin' && (!opportunity.author || !opportunity.author.equals(req.user.id))) return res.status(403).json({ message: 'Only the posting alum can edit this post.' });
    const allowed = ['title', 'company', 'description', 'location', 'workMode', 'employmentType', 'date', 'capacity', 'link', 'expiresAt'];
    for (const field of allowed) if (field in req.body) opportunity[field] = req.body[field];
    if (!opportunity.title?.trim() || !opportunity.company?.trim() || !opportunity.description?.trim()) return res.status(400).json({ message: 'Keep a title, organization, and description.' });
    if (opportunity.type === 'office_visit' && new Date(opportunity.date) <= new Date()) return res.status(400).json({ message: 'A workplace visit needs a future date.' });
    if (opportunity.capacity < opportunity.applications.length) return res.status(400).json({ message: 'Capacity cannot be lower than current responses.' });
    await opportunity.save();
    res.json(await opportunity.populate('author', 'name role company jobTitle graduationYear'));
  } catch (error) { next(error); }
});

router.patch('/:id/applications/:applicationId', async (req, res, next) => {
  try {
    const opportunity = await Opportunity.findById(req.params.id);
    if (!opportunity) return res.status(404).json({ message: 'Opportunity not found.' });
    if (!opportunity.author || (!opportunity.author.equals(req.user.id) && req.user.role !== 'admin')) return res.status(403).json({ message: 'Only the posting alum can review responses.' });
    if (!['In review', 'Contacted', 'Accepted', 'Declined'].includes(req.body.status)) return res.status(400).json({ message: 'Choose a valid application status.' });
    const application = opportunity.applications.id(req.params.applicationId);
    if (!application) return res.status(404).json({ message: 'Application not found.' });
    application.status = req.body.status;
    await opportunity.save();
    res.json({ message: 'Student response updated.' });
  } catch (error) { next(error); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const opportunity = await Opportunity.findById(req.params.id);
    if (!opportunity) return res.status(404).json({ message: 'Opportunity not found.' });
    if (req.user.role !== 'admin' && (!opportunity.author || !opportunity.author.equals(req.user.id))) return res.status(403).json({ message: 'Only the posting alum or an admin can remove this post.' });
    await opportunity.deleteOne();
    res.json({ message: 'Opportunity removed.' });
  } catch (error) { next(error); }
});

export default router;
