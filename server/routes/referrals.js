import { Router } from 'express';
import mongoose from 'mongoose';
import ReferralRequest from '../models/ReferralRequest.js';
import User from '../models/User.js';

const router = Router();
const people = [{ path: 'student', select: 'name email graduationYear department skills' }, { path: 'alumnus', select: 'name email company jobTitle' }];

router.get('/', async (req, res, next) => {
  try {
    if (!['student', 'alumni'].includes(req.user.role)) return res.status(403).json({ message: 'Referral requests are available to students and alumni.' });
    const key = req.user.role === 'student' ? 'student' : 'alumnus';
    const rows = await ReferralRequest.find({ [key]: req.user.id }).populate(people).sort({ updatedAt: -1 }).limit(100);
    res.json(rows);
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    if (req.user.role !== 'student') return res.status(403).json({ message: 'Only student accounts can request a job referral.' });
    const { alumnusId, company, jobTitle, jobUrl = '', message } = req.body;
    if (!mongoose.isValidObjectId(alumnusId)) return res.status(400).json({ message: 'Choose an alumni contact at the target company.' });
    if (typeof company !== 'string' || company.trim().length < 2 || company.length > 120 || typeof jobTitle !== 'string' || jobTitle.trim().length < 2 || jobTitle.length > 140) return res.status(400).json({ message: 'Enter the company and role you are applying for.' });
    if (typeof message !== 'string' || message.trim().length < 10 || message.length > 800) return res.status(400).json({ message: 'Write a short introduction (10–800 characters) for your referral request.' });
    if (jobUrl && (typeof jobUrl !== 'string' || jobUrl.length > 500 || !/^https?:\/\//i.test(jobUrl))) return res.status(400).json({ message: 'Use a valid http or https job link.' });
    const alumnus = await User.findOne({ _id: alumnusId, role: 'alumni', verificationStatus: { $nin: ['pending', 'rejected'] } }).select('company');
    if (!alumnus) return res.status(404).json({ message: 'This verified alumni account is not available for referrals.' });
    if (!alumnus.company || alumnus.company.trim().toLowerCase() !== company.trim().toLowerCase()) return res.status(400).json({ message: 'Choose an alum who works at the company listed on the request.' });
    const duplicate = await ReferralRequest.exists({ student: req.user.id, alumnus: alumnusId, company: new RegExp(`^${company.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), jobTitle: new RegExp(`^${jobTitle.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), status: { $in: ['Requested', 'Accepted', 'Referred'] } });
    if (duplicate) return res.status(409).json({ message: 'You already have an active request for this role with this alum.' });
    const row = await ReferralRequest.create({ student: req.user.id, alumnus: alumnusId, company: company.trim(), jobTitle: jobTitle.trim(), jobUrl: jobUrl.trim(), message: message.trim() });
    res.status(201).json(await row.populate(people));
  } catch (error) { next(error); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid referral request.' });
    const row = await ReferralRequest.findById(req.params.id);
    if (!row) return res.status(404).json({ message: 'Referral request not found.' });
    const nextStatus = req.body.status;
    if (row.alumnus.equals(req.user.id)) {
      if (row.status === 'Requested' && ['Accepted', 'Declined'].includes(nextStatus)) row.status = nextStatus;
      else if (row.status === 'Accepted' && nextStatus === 'Referred') row.status = nextStatus;
      else return res.status(409).json({ message: 'Alumni can accept or decline a new request, then mark an accepted request as referred.' });
      if ('alumniNote' in req.body) row.alumniNote = String(req.body.alumniNote).trim().slice(0, 500);
    } else if (row.student.equals(req.user.id)) {
      const allowed = { Referred: ['Applied', 'Closed'], Applied: ['Interview', 'Offer', 'Closed'], Interview: ['Offer', 'Closed'], Offer: ['Closed'] };
      if (!allowed[row.status]?.includes(nextStatus)) return res.status(409).json({ message: 'That application update is not available at this stage.' });
      row.status = nextStatus;
    } else return res.status(403).json({ message: 'Only the requesting student or addressed alum can update this request.' });
    await row.save();
    res.json(await row.populate(people));
  } catch (error) { next(error); }
});

export default router;
