import { Router } from 'express';
import Event from '../models/Event.js';

const router = Router();
router.get('/', async (_req, res, next) => {
  try { res.json(await Event.find({ date: { $gte: new Date(Date.now() - 86400000) } }).sort({ date: 1 }).limit(100)); }
  catch (error) { next(error); }
});
router.post('/', async (req, res, next) => {
  try {
    if (req.user.role !== 'admin' && (req.user.role !== 'alumni' || ['pending', 'rejected'].includes(req.user.verificationStatus))) return res.status(403).json({ message: 'A verified alumni account is required to create community events.' });
    const { title, description, date, format, location, capacity } = req.body;
    if (!title?.trim() || !date || new Date(date) <= new Date()) return res.status(400).json({ message: 'Add a title and a future event date.' });
    const event = await Event.create({ title, description, date, format, location, capacity, category: 'community', createdBy: req.user.id });
    res.status(201).json(event);
  } catch (error) { next(error); }
});
router.post('/:id/rsvp', async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found.' });
    const isGoing = event.attendees.some((id) => id.equals(req.user.id));
    if (isGoing) {
      event.attendees.pull(req.user.id);
      await event.save();
      return res.json(event);
    }
    const joined = await Event.findOneAndUpdate(
      { _id: event.id, attendees: { $ne: req.user.id }, $expr: { $lt: [{ $size: '$attendees' }, '$capacity'] } },
      { $addToSet: { attendees: req.user.id } }, { new: true },
    );
    if (!joined) return res.status(409).json({ message: 'This event has reached capacity. Refresh and try again.' });
    res.json(joined);
  } catch (error) { next(error); }
});
router.patch('/:id', async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found.' });
    if (req.user.role !== 'admin' && !event.createdBy?.equals(req.user.id)) return res.status(403).json({ message: 'Only the event owner can edit it.' });
    const allowed = ['title', 'description', 'date', 'format', 'location', 'capacity'];
    for (const field of allowed) if (field in req.body) event[field] = req.body[field];
    if (!event.title?.trim() || !event.date || new Date(event.date) <= new Date()) return res.status(400).json({ message: 'Keep a title and future event date.' });
    if (event.capacity < event.attendees.length) return res.status(400).json({ message: 'Capacity cannot be lower than current attendance.' });
    await event.save();
    res.json(event);
  } catch (error) { next(error); }
});
router.delete('/:id', async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found.' });
    if (req.user.role !== 'admin' && !event.createdBy?.equals(req.user.id)) return res.status(403).json({ message: 'Only the alum who created this event can remove it.' });
    await event.deleteOne();
    res.json({ message: 'Event removed.' });
  } catch (error) { next(error); }
});
export default router;
