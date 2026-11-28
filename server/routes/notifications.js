import { Router } from 'express';
import Event from '../models/Event.js';
import MentorshipRequest from '../models/MentorshipRequest.js';

const router = Router();
router.get('/', async (req, res, next) => {
  try {
    const now = new Date();
    const later = new Date(Date.now() + 30 * 86400000);
    const [requests, events] = await Promise.all([
      MentorshipRequest.find({ mentor: req.user.id, status: 'Pending' }).populate('requester', 'name').sort({ createdAt: -1 }).limit(10),
      Event.find({ attendees: req.user.id, date: { $gte: now, $lte: later } }).sort({ date: 1 }).limit(10),
    ]);
    const items = [
      ...requests.map((request) => ({ id: `mentor-${request.id}`, type: 'mentorship', title: 'Mentorship request', detail: `${request.requester?.name || 'An alum'} asked to connect about ${request.topic}.`, date: request.createdAt })),
      ...events.map((event) => ({ id: `event-${event.id}`, type: 'event', title: 'Upcoming event', detail: `${event.title} is on ${event.date.toLocaleDateString()}.`, date: event.date })),
    ].sort((a, b) => new Date(b.date) - new Date(a.date));
    res.json(items);
  } catch (error) { next(error); }
});
export default router;
