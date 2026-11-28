import { Router } from 'express';
import Alumni from '../models/Alumni.js';
import Conversation from '../models/Conversation.js';
import Event from '../models/Event.js';
import MentorshipRequest from '../models/MentorshipRequest.js';
import Opportunity from '../models/Opportunity.js';
import User from '../models/User.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const now = new Date();
    const [totalAlumni, connectedThreads, openJobs, upcomingEvents, byDepartment, eventRows, newAlumni, jobs, events, mentorship] = await Promise.all([
      Alumni.countDocuments(),
      Conversation.countDocuments(),
      Opportunity.countDocuments({ type: 'job', expiresAt: { $gte: now } }),
      Event.countDocuments({ date: { $gte: now } }),
      Alumni.aggregate([
        { $match: { department: { $nin: ['', null] } } },
        { $group: { _id: '$department', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: 8 },
      ]),
      Event.find({ date: { $gte: now } }).sort({ date: 1 }).limit(5).select('title date format capacity attendees').lean(),
      User.find({ role: 'alumni' }).sort({ createdAt: -1 }).limit(8).select('name createdAt verificationStatus').lean(),
      Opportunity.find({ type: 'job' }).sort({ createdAt: -1 }).limit(8).select('title company createdAt expiresAt').lean(),
      Event.find().sort({ createdAt: -1 }).limit(8).select('title createdAt').lean(),
      MentorshipRequest.find().sort({ createdAt: -1 }).limit(8).populate('requester', 'name').select('topic createdAt requester').lean(),
    ]);
    const activity = [
      ...newAlumni.map((item) => ({ type: 'alumni', title: 'New alumni registered', detail: item.name, createdAt: item.createdAt })),
      ...jobs.map((item) => ({ type: 'job', title: 'Job opportunity posted', detail: `${item.title} · ${item.company}`, createdAt: item.createdAt })),
      ...events.map((item) => ({ type: 'event', title: 'Community event announced', detail: item.title, createdAt: item.createdAt })),
      ...mentorship.map((item) => ({ type: 'mentorship', title: 'Mentorship request sent', detail: `${item.topic}${item.requester?.name ? ` · ${item.requester.name}` : ''}`, createdAt: item.createdAt })),
    ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 8);

    res.json({
      totals: { alumni: totalAlumni, connections: connectedThreads, openJobs, upcomingEvents },
      byDepartment: byDepartment.map(({ _id, count }) => ({ department: _id, count })),
      recentActivity: activity,
      upcoming: eventRows.map((event) => ({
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
