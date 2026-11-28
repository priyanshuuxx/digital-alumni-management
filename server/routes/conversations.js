import { Router } from 'express';
import mongoose from 'mongoose';
import Conversation from '../models/Conversation.js';
import User from '../models/User.js';

const router = Router();
const isParticipant = (conversation, userId) => conversation.participants.some((participant) => String(participant?._id || participant) === String(userId));

router.get('/', async (req, res, next) => {
  try {
    const rows = await Conversation.find({ participants: req.user.id }).populate('participants', 'name role company jobTitle graduationYear lastSeen').sort({ updatedAt: -1 }).limit(100);
    res.json(rows);
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    if (!['student', 'alumni', 'admin'].includes(req.user.role)) return res.status(403).json({ message: 'Your account cannot start a conversation.' });
    const { alumniId, body } = req.body;
    if (!mongoose.isValidObjectId(alumniId) || typeof body !== 'string' || body.trim().length < 2 || body.trim().length > 2000) return res.status(400).json({ message: 'Choose an alum and write a message (2–2,000 characters).' });
    const alum = await User.findOne({ _id: alumniId, role: 'alumni' });
    if (!alum) return res.status(404).json({ message: 'That alumni account is unavailable for contact.' });
    if (alum.id === req.user.id) return res.status(400).json({ message: 'Choose another alum to start a conversation.' });
    const ids = [req.user.id, alum.id].sort();
    const key = ids.join(':');
    let conversation = await Conversation.findOne({ key });
    if (!conversation) conversation = new Conversation({ key, participants: ids, messages: [] });
    conversation.messages.push({ sender: req.user.id, body: body.trim() });
    await conversation.save();
    res.status(201).json(await conversation.populate('participants', 'name role company jobTitle graduationYear lastSeen'));
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const conversation = await Conversation.findById(req.params.id).populate('participants', 'name role company jobTitle graduationYear lastSeen').populate('messages.sender', 'name role');
    if (!conversation) return res.status(404).json({ message: 'Conversation not found.' });
    if (!isParticipant(conversation, req.user.id)) return res.status(403).json({ message: 'You are not part of this conversation.' });
    res.json(conversation);
  } catch (error) { next(error); }
});

router.post('/:id/messages', async (req, res, next) => {
  try {
    const body = typeof req.body.body === 'string' ? req.body.body.trim() : '';
    if (body.length < 2 || body.length > 2000) return res.status(400).json({ message: 'Messages must be 2–2,000 characters.' });
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) return res.status(404).json({ message: 'Conversation not found.' });
    if (!isParticipant(conversation, req.user.id)) return res.status(403).json({ message: 'You are not part of this conversation.' });
    conversation.messages.push({ sender: req.user.id, body });
    await conversation.save();
    res.status(201).json(await conversation.populate('participants', 'name role company jobTitle graduationYear lastSeen'));
  } catch (error) { next(error); }
});

export default router;
