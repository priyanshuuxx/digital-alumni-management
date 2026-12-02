import {scoreMentor} from '../services/mentorScore.js';
import { Router } from 'express';
import User from '../models/User.js';
import MentorshipRequest from '../models/MentorshipRequest.js';

const router = Router();
router.get('/mentors', async (req, res, next) => {
  try {
    const mentors = await User.find({ role: 'alumni', suspended:{$ne:true}, openToMentoring: true, verificationStatus: { $nin: ['pending', 'rejected'] }, _id: { $ne: req.user.id } }).sort({ name: 1 }).limit(200);
    const reserved=await MentorshipRequest.find({mentor:{$in:mentors.map(m=>m._id)},reservedAt:{$gte:new Date()}}).select('mentor reservedAt').lean();
    const booked=new Set(reserved.map(r=>r.mentor+':'+r.reservedAt.toISOString()));
    const matches = mentors.map((person) => {
      const score = scoreMentor(req.user,person);
      return { _id: person.id, name: person.name, company: person.company, role: person.jobTitle, department: person.department, graduationYear: person.graduationYear, location: person.location, bio: person.bio, skills: person.skills, ...score, slots:person.mentorSlots.filter(t=>t>new Date()&&!booked.has(person.id+':'+t.toISOString())), openToMentoring: person.openToMentoring };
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
    const mentor = await User.findOne({ _id: mentorId, role: 'alumni', suspended:{$ne:true}, openToMentoring: true, verificationStatus: { $nin: ['pending', 'rejected'] } });
    if (!mentor || mentor.id === req.user.id) return res.status(404).json({ message: 'That mentor is unavailable.' });
    const slots=mentor.mentorSlots.filter(t=>t>new Date());
    const slot=req.body.slot?new Date(req.body.slot):null;
    if((slots.length || slot) && !slots.some(t=>+t===+slot))return res.status(409).json({message:'Choose a published appointment slot.'});
    const duplicate = await MentorshipRequest.exists({ requester: req.user.id, mentor: mentor._id, status: 'Pending' });
    if (duplicate) return res.status(409).json({ message: 'You already have a pending request with this mentor.' });
    const request = await MentorshipRequest.create({ requester: req.user.id, mentor: mentor._id, reservedAt:slot || undefined, goal:topic.trim(), topic: topic.trim(), message: message.trim() });
    res.status(201).json(await request.populate([{ path: 'requester', select: 'name email' }, { path: 'mentor', select: 'name email company jobTitle' }]));
  } catch (error) { if(error.code===11000)return res.status(409).json({message:'This time is already reserved.'});next(error); }
});
router.patch('/requests/:id/progress',async(req,res,next)=>{
  try{
    const {goal,progress}=req.body;
    if(typeof goal!=='string'||!goal.trim()||goal.length>300||typeof progress!=='string'||progress.length>1000)return res.status(400).json({message:'Provide a goal and progress note within the field limits.'});
    const row=await MentorshipRequest.findOneAndUpdate({_id:req.params.id,$or:[{mentor:req.user.id},{requester:req.user.id}],status:{$in:['Pending','Accepted','Scheduled','Completed']}},{$set:{goal:goal.trim(),progress:progress.trim()}},{new:true});
    if(!row)return res.status(404).json({message:'Mentorship request unavailable.'});
    res.json({goal:row.goal,progress:row.progress});
  }catch(e){next(e);}
});
router.patch('/requests/:id', async (req, res, next) => {
  try {
    if (!['Accepted', 'Declined', 'Scheduled', 'Cancelled', 'Completed'].includes(req.body.status)) return res.status(400).json({ message: 'Choose accept, decline, or schedule.' });
    const request = await MentorshipRequest.findById(req.params.id).populate('mentor', 'email');
    if (!request) return res.status(404).json({ message: 'Request not found.' });
    if (req.body.status === 'Cancelled' && (request.requester.equals(req.user.id) || request.mentor._id.equals(req.user.id)) && ['Pending','Accepted','Scheduled'].includes(request.status)) {
      request.reservedAt=undefined;
      request.status = 'Cancelled';
      await request.save();
      return res.json(await request.populate([{path:'mentor',select:'name email'},{path:'requester',select:'name email'}]));
    }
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
      const slots=req.user.mentorSlots.filter(t=>t>new Date());
      if(slots.length && !slots.some(t=>+t===+scheduledAt) && +request.reservedAt!==+scheduledAt) return res.status(409).json({message:'Choose a published appointment time.'});
      request.reservedAt=scheduledAt;
      request.scheduledAt = scheduledAt;
      request.meetingLink = meetingLink.slice(0, 500);
    } else if (req.body.status === 'Completed') {
      if (request.status !== 'Scheduled' || request.scheduledAt > new Date()) return res.status(409).json({ message:'Complete a scheduled session after its start time.' });
    } else {
      if (!['Accepted','Declined'].includes(req.body.status) || request.status !== 'Pending') return res.status(409).json({ message: 'This mentorship request already has a response.' });
      request.scheduledAt = null;
      request.meetingLink = '';
    }
    if(['Completed','Declined'].includes(req.body.status))request.reservedAt=undefined;
    request.status = req.body.status;
    await request.save();
    res.json(await request.populate([{ path: 'requester', select: 'name email' }, { path: 'mentor', select: 'name email company jobTitle' }]));
  } catch (error) {
    if (error.code === 11000 || error.name === 'VersionError') return res.status(409).json({message:'The slot is booked or the request has changed. Refresh and choose again.'});
    next(error);
  }
});
export default router;
