import Conversation from '../models/Conversation.js';
import { Router } from 'express';
import Event from '../models/Event.js';
import MentorshipRequest from '../models/MentorshipRequest.js';

const router = Router();
router.get('/', async (req, res, next) => {
  try {
    const now = new Date();
    const later = new Date(Date.now() + 30 * 86400000);
    const [requests, events, threads] = await Promise.all([
      MentorshipRequest.find({ mentor: req.user.id, status: 'Pending' }).populate('requester', 'name').sort({ createdAt: -1 }).limit(10),
      Event.find({ attendees: req.user.id, date: { $gte: now, $lte: later } }).sort({ date: 1 }).limit(10),
      Conversation.find({participants:req.user.id,messages:{$elemMatch:{sender:{$ne:req.user._id},readAt:null}}}).sort({updatedAt:-1}).limit(20).select('_id updatedAt').lean(),
    ]);
    const items = [
      ...threads.map(thread=>({id:'message-'+thread._id,type:'message',title:'Unread conversation',detail:'Open your inbox to read new messages.',date:thread.updatedAt})),
      ...requests.map((request) => ({ id: `mentor-${request.id}`, type: 'mentorship', title: 'Mentorship request', detail: `${request.requester?.name || 'An alum'} asked to connect about ${request.topic}.`, date: request.createdAt })),
      ...events.map((event) => ({ id: `event-${event.id}`, type: 'event', title: 'Upcoming event', detail: `${event.title} is on ${event.date.toLocaleDateString()}.`, date: event.date })),
    ].sort((a, b) => new Date(b.date) - new Date(a.date));
    const read = new Set(req.user.readUpdates || []);
    res.json(items.map((item) => ({ ...item, read: read.has(item.id) })));
  } catch (error) { next(error); }
});
router.patch('/read', async (req, res, next) => {
  try {
    const visibleIds = Array.isArray(req.body.ids) ? req.body.ids.filter((id) => typeof id === 'string' && id.length <= 100).slice(0, 100) : [];
    const ids = req.body.all === true ? (await notificationIds(req.user)).map((item) => item.id) : visibleIds;
    await req.user.updateOne({ $addToSet: { readUpdates: { $each: ids } } });
    res.json({ marked: ids.length });
  } catch (error) { next(error); }
});

async function notificationIds(user) {
  const now = new Date();
  const later = new Date(Date.now() + 30 * 86400000);
  const [requests, events, threads] = await Promise.all([
    MentorshipRequest.find({ mentor: user.id, status: 'Pending' }).select('_id').limit(10),
    Event.find({ attendees: user.id, date: { $gte: now, $lte: later } }).select('_id').limit(10),
    Conversation.find({ participants: user.id, messages: { $elemMatch: { sender: { $ne: user._id }, readAt: null } } }).select('_id').limit(20),
  ]);
  return [...threads.map((row) => ({ id: `message-${row.id}` })), ...requests.map((row) => ({ id: `mentor-${row.id}` })), ...events.map((row) => ({ id: `event-${row.id}` }))];
}
export default router;
