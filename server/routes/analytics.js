import { Router } from 'express';
import Alumni from '../models/Alumni.js';
import User from '../models/User.js';
import Event from '../models/Event.js';
import MentorshipRequest from '../models/MentorshipRequest.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const allowedRanges = new Set(['30', '90', '365', 'all']);
    const range = allowedRanges.has(String(req.query.range)) ? String(req.query.range) : '90';
    const since = range === 'all' ? new Date(0) : new Date(Date.now() - Number(range) * 86400000);
    const [summaryRows, byYear, byDepartment, byCity, accounts, upcoming, eventCount, attendance, mentorship, byCompany, bySector, topSkills] = await Promise.all([
      Alumni.aggregate([{ $group: { _id: null, total: { $sum: 1 }, connected: { $sum: { $cond: [{ $eq: ['$status', 'Connected'] }, 1, 0] } }, sample: { $sum: { $cond: [{ $eq: ['$recordOrigin', 'sample'] }, 1, 0] } } } }]),
      Alumni.aggregate([{ $group: { _id: '$graduationYear', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
      Alumni.aggregate([{ $group: { _id: '$department', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 8 }]),
      Alumni.aggregate([{ $match: { location: { $nin: ['', null] } } }, { $group: { _id: '$location', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 8 }]),
      User.countDocuments({ createdAt: { $gte: since } }),
      Event.countDocuments({ date: { $gte: new Date() } }),
      Event.countDocuments({ createdAt: { $gte: since } }),
      Event.aggregate([{ $match: { createdAt: { $gte: since } } }, { $project: { count: { $size: '$attendees' } } }, { $group: { _id: null, total: { $sum: '$count' } } }]),
      MentorshipRequest.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      User.aggregate([{ $match: { role: 'alumni', verificationStatus: { $nin: ['pending', 'rejected'] }, company: { $nin: ['', null] } } }, { $group: { _id: '$company', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 8 }]),
      User.aggregate([{ $match: { role: 'alumni', verificationStatus: { $nin: ['pending', 'rejected'] }, employmentSector: { $nin: ['', null] } } }, { $group: { _id: '$employmentSector', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 8 }]),
      User.aggregate([{ $match: { role: 'alumni', verificationStatus: { $nin: ['pending', 'rejected'] } } }, { $unwind: '$skills' }, { $match: { skills: { $nin: ['', null] } } }, { $group: { _id: '$skills', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 10 }]),
    ]);
    const users = await User.aggregate([{ $match: { role: 'alumni' } }, { $group: { _id: null, mentors: { $sum: { $cond: ['$openToMentoring', 1, 0] } }, openToWork: { $sum: { $cond: ['$openToWork', 1, 0] } } } }]);
    res.json({
      range, totalAlumni: summaryRows[0]?.total || 0, connectedAlumni: summaryRows[0]?.connected || 0,
      sampleAlumni: summaryRows[0]?.sample || 0, accountsCreated: accounts,
      mentors: users[0]?.mentors || 0, openToWork: users[0]?.openToWork || 0,
      upcomingEvents: upcoming, eventsCreated: eventCount, eventRsvps: attendance[0]?.total || 0,
      mentorship: Object.fromEntries(mentorship.map((row) => [row._id.toLowerCase(), row.count])),
      byYear: byYear.filter((row) => row._id), byDepartment: byDepartment.filter((row) => row._id), byCity,
      byCompany, bySector, topSkills,
    });
  } catch (error) { next(error); }
});

export default router;
