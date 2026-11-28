import { Router } from 'express';
import Alumni from '../models/Alumni.js';
import Conversation from '../models/Conversation.js';
import Event from '../models/Event.js';
import MentorshipRequest from '../models/MentorshipRequest.js';
import Opportunity from '../models/Opportunity.js';
import ReferralRequest from '../models/ReferralRequest.js';
import User from '../models/User.js';

const router = Router();
const activeMentorship = { $in: ['Pending', 'Accepted', 'Scheduled'] };
const verifiedAlumni = { role: 'alumni', verificationStatus: { $nin: ['pending', 'rejected'] } };

async function adminOverview(now) {
  const [students, alumni, verified, pending, directory, connections, openJobs, upcomingEvents, active,
    byDepartment, employment, referrals, reviews] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: 'alumni' }),
    User.countDocuments(verifiedAlumni),
    User.countDocuments({ role: 'alumni', verificationStatus: 'pending' }),
    Alumni.countDocuments(),
    Conversation.countDocuments(),
    Opportunity.countDocuments({ type: 'job', expiresAt: { $gte: now } }),
    Event.countDocuments({ date: { $gte: now } }),
    MentorshipRequest.countDocuments({ status: activeMentorship }),
    Alumni.aggregate([
      { $match: { department: { $nin: ['', null] } } },
      { $group: { _id: '$department', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 8 },
    ]),
    User.aggregate([
      { $match: verifiedAlumni },
      { $group: { _id: { $cond: [{ $ne: [{ $ifNull: ['$company', ''] }, ''] }, 'Company reported', 'Company unspecified'] }, count: { $sum: 1 } } },
    ]),
    ReferralRequest.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    User.find({ role: 'alumni', verifiedAt: { $ne: null } }).sort({ verifiedAt: -1 }).limit(5).select('name verifiedAt').lean(),
  ]);
  return {
    totals: { students, alumni: directory, alumniAccounts: alumni, verified, pending, activeMentorship: active, connections, openJobs, upcomingEvents },
    byDepartment: byDepartment.map(({ _id, count }) => ({ department: _id, count })),
    employment, referrals,
    recentActivity: reviews.map((item) => ({ type: 'alumni', title: 'Alumni verification approved', detail: item.name, createdAt: item.verifiedAt })),
  };
}

async function memberOverview(user, now) {
  const isAlumni = user.role === 'alumni';
  const ownMentorship = { [isAlumni ? 'mentor' : 'requester']: user.id };
  const ownReferrals = { [isAlumni ? 'alumnus' : 'student']: user.id };
  const ownJobs = { ...(isAlumni ? { author: user.id } : {}), type: 'job', expiresAt: { $gte: now } };
  const [mentorship, referrals, pendingMentorship, pendingReferrals, connections, openJobs, upcomingEvents, jobs, mentors, sessions] = await Promise.all([
    MentorshipRequest.find(ownMentorship).sort({ updatedAt: -1 }).limit(4).select('topic status').lean(),
    ReferralRequest.find(ownReferrals).sort({ updatedAt: -1 }).limit(4).select('company jobTitle status').lean(),
    MentorshipRequest.countDocuments({ ...ownMentorship, status: 'Pending' }),
    ReferralRequest.countDocuments({ ...ownReferrals, status: 'Requested' }),
    Conversation.countDocuments({ participants: user.id }),
    Opportunity.countDocuments(ownJobs),
    Event.countDocuments({ date: { $gte: now } }),
    Opportunity.find(ownJobs).sort({ createdAt: -1 }).limit(4).select('title company').lean(),
    isAlumni ? [] : User.find({ ...verifiedAlumni, openToMentoring: true }).sort({ name: 1 }).limit(4).select('name jobTitle department').lean(),
    MentorshipRequest.find({ ...ownMentorship, scheduledAt: { $gte: now }, status: 'Scheduled' })
      .sort({ scheduledAt: 1 }).limit(4).select('topic scheduledAt').lean(),
  ]);
  return {
    totals: { connections, pendingMentorship, pendingReferrals, openJobs, upcomingEvents },
    mentorship, referrals, jobs, mentors, sessions,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const now = new Date();
    const [summary, events] = await Promise.all([
      req.user.role === 'admin' ? adminOverview(now) : memberOverview(req.user, now),
      Event.find({ date: { $gte: now } }).sort({ date: 1 }).limit(5).select('title date format capacity attendees').lean(),
    ]);
    res.json({
      byDepartment: [],
      recentActivity: [],
      ...summary,
      upcoming: events.map((event) => ({
        id: event._id,
        title: event.title,
        date: event.date,
        type: event.format === 'In person' ? 'Offline' : event.format === 'Virtual' ? 'Online' : 'Hybrid',
        status: event.attendees.length >= event.capacity ? 'Full' : 'Registration open',
      })),
    });
  } catch (error) { next(error); }
});

export default router;
