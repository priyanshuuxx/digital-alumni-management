import { Router } from 'express';
import User from '../models/User.js';
import MentorshipRequest from '../models/MentorshipRequest.js';

const router = Router();
router.get('/mentors', async (req, res, next) => {
  try {
    const mentors = await User.find({ role: 'alumni', openToMentoring: true, verificationStatus: { $nin: ['pending', 'rejected'] }, _id: { $ne: req.user.id } }).sort({ name: 1 }).limit(200);
    const normalize = (items = []) => [...new Set(items.map((value) => String(value).trim().toLowerCase()).filter(Boolean))];
    const studentSkills = normalize(req.user.skills);
    const interests = normalize(req.user.careerInterests);
    const department = String(req.user.department || '').trim().toLowerCase();
    const matches = mentors.map((person) => {
      const mentorSkills = normalize([...(person.skills || []), person.jobTitle, person.company, person.bio]);
      const matchingSkills = studentSkills.filter((skill) => mentorSkills.some((mentorSkill) => mentorSkill.includes(skill) || skill.includes(mentorSkill)));
      const matchedInterests = interests.filter((interest) => mentorSkills.some((mentorSkill) => mentorSkill.includes(interest) || interest.includes(mentorSkill)));
      const skillScore = studentSkills.length ? matchingSkills.length / studentSkills.length * 40 : 0;
      const interestScore = interests.length ? matchedInterests.length / interests.length * 30 : 0;
      const departmentMatch = department && department === String(person.department || '').trim().toLowerCase();
      const score = Math.round(skillScore + interestScore + (departmentMatch ? 20 : 0) + 10);
      return { _id: person.id, name: person.name, company: person.company, role: person.jobTitle, department: person.department, graduationYear: person.graduationYear, location: person.location, bio: person.bio, skills: person.skills, matchScore: score, matchingSkills, matchedInterests, departmentMatch, openToMentoring: person.openToMentoring };
    }).sort((a, b) => b.matchScore - a.matchScore || a.name.localeCompare(b.name));
    res.json(matches);
  } catch (error) { next(error); }
});
router.get('/requests', async (req, res, next) => {
  try {
    const query = [{ requester: req.user.id }, { mentor: req.user.id }];
    const requests = await MentorshipRequest.find({ $or: query }).populate('requester', 'name email').populate('mentor', 'name email company jobTitle').sort({ createdAt: -1 }).limit(100);
    res.json(requests);
  } catch (error) { next(error); }
});
router.post('/requests', async (req, res, next) => {
  try {
    const { mentorId, topic, message } = req.body;
    if (!topic?.trim() || !message?.trim() || message.trim().length > 800) return res.status(400).json({ message: 'Add a topic and a message (up to 800 characters).' });
    const mentor = await User.findOne({ _id: mentorId, role: 'alumni', openToMentoring: true, verificationStatus: { $nin: ['pending', 'rejected'] } });
    if (!mentor || mentor.id === req.user.id) return res.status(404).json({ message: 'That mentor is unavailable.' });
    const duplicate = await MentorshipRequest.exists({ requester: req.user.id, mentor: mentor._id, status: 'Pending' });
    if (duplicate) return res.status(409).json({ message: 'You already have a pending request with this mentor.' });
    const request = await MentorshipRequest.create({ requester: req.user.id, mentor: mentor._id, topic: topic.trim(), message: message.trim() });
    res.status(201).json(await request.populate([{ path: 'requester', select: 'name email' }, { path: 'mentor', select: 'name email company jobTitle' }]));
  } catch (error) { next(error); }
});
router.patch('/requests/:id', async (req, res, next) => {
  try {
    if (!['Accepted', 'Declined', 'Scheduled'].includes(req.body.status)) return res.status(400).json({ message: 'Choose accept, decline, or schedule.' });
    const request = await MentorshipRequest.findById(req.params.id).populate('mentor', 'email');
    if (!request) return res.status(404).json({ message: 'Request not found.' });
    if (!request.mentor._id.equals(req.user.id)) return res.status(403).json({ message: 'Only the requested mentor can respond.' });
    if (req.body.status === 'Scheduled') {
      const scheduledAt = new Date(req.body.scheduledAt);
      if (request.status !== 'Accepted' && request.status !== 'Scheduled') return res.status(409).json({ message: 'Accept the mentorship request before scheduling a session.' });
      if (!req.body.scheduledAt || Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date()) return res.status(400).json({ message: 'Choose a future date and time for the session.' });
      const meetingLink = typeof req.body.meetingLink === 'string' ? req.body.meetingLink.trim() : '';
      if (meetingLink) {
        try { if (!['http:', 'https:'].includes(new URL(meetingLink).protocol)) throw new Error(); }
        catch { return res.status(400).json({ message: 'Meeting links must use a valid http or https address.' }); }
      }
      request.scheduledAt = scheduledAt;
      request.meetingLink = meetingLink.slice(0, 500);
    } else {
      if (request.status !== 'Pending') return res.status(409).json({ message: 'This mentorship request already has a response.' });
      request.scheduledAt = null;
      request.meetingLink = '';
    }
    request.status = req.body.status;
    await request.save();
    res.json(await request.populate([{ path: 'requester', select: 'name email' }, { path: 'mentor', select: 'name email company jobTitle' }]));
  } catch (error) { next(error); }
});
export default router;
