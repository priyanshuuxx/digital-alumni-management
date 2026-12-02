import { Router } from 'express';
import mongoose from 'mongoose';
import ReferralRequest from '../models/ReferralRequest.js';
import File from '../models/PrivateDocument.js';
import Opportunity from '../models/Opportunity.js';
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
    const alumnus = await User.findOne({ _id: alumnusId, role: 'alumni', offerReferrals:true, suspended:{$ne:true}, verificationStatus: { $nin: ['pending', 'rejected'] } }).select('company');
    if (!alumnus) return res.status(404).json({ message: 'This verified alumni account is not available for referrals.' });
    if (!alumnus.company || alumnus.company.trim().toLowerCase() !== company.trim().toLowerCase()) return res.status(400).json({ message: 'Choose an alum who works at the company listed on the request.' });
    const posting=req.body.opportunityId ? await Opportunity.findOne({_id:req.body.opportunityId,type:'job',expiresAt:{$gte:new Date()}}) : null;
    if(req.body.opportunityId && (!posting || posting.company.toLowerCase()!==company.trim().toLowerCase() || posting.title!==jobTitle.trim()))return res.status(400).json({message:'Choose an open opportunity at this company.'});
    const file=req.body.attachResume===true ? await File.findOne({owner:req.user.id,kind:'resume'}) : null;
    if(req.body.attachResume===true&&!file)return res.status(400).json({message:'Upload your resume in My profile first.'});
    const activeKey=JSON.stringify([req.user.id,alumnusId,company.trim().toLowerCase(),jobTitle.trim().toLowerCase()]);
    const duplicate = await ReferralRequest.exists({ student: req.user.id, alumnus: alumnusId, company: new RegExp(`^${company.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), jobTitle: new RegExp(`^${jobTitle.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), status: { $in: ['Requested','Under review','Additional information required','Accepted','Referred','Applied','Interview','Offer'] } });
    if (duplicate) return res.status(409).json({ message: 'You already have an active request for this role with this alum.' });
    const row = await ReferralRequest.create({student:req.user.id,alumnus:alumnusId,company:company.trim(),jobTitle:jobTitle.trim(),jobUrl:jobUrl.trim(),message:message.trim(),opportunity:posting?._id,activeKey,attachment:file?.bytes,hasAttachment:!!file,history:[{status:'Requested',actor:req.user.id}]});
    res.status(201).json(await ReferralRequest.findById(row.id).populate(people));
  }catch(error){if(error.code===11000)return res.status(409).json({message:'An active referral already exists.'});next(error);}
});

router.patch('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid referral request.' });
    const row = await ReferralRequest.findById(req.params.id);
    if (!row) return res.status(404).json({ message: 'Referral request not found.' });
    const nextStatus = req.body.status;
    const reviewer=row.alumnus.equals(req.user.id);
    if(!reviewer&&!row.student.equals(req.user.id))return res.status(403).json({message:'Only referral participants may update it.'});
    const transitions=reviewer ? {
      Requested:['Under review','Additional information required','Accepted','Declined'],
      'Under review':['Additional information required','Accepted','Declined'],
      'Additional information required':['Accepted','Declined'],
      Accepted:['Referred','Closed'],Referred:['Closed']
    } : {Requested:['Withdrawn'],'Under review':['Withdrawn'],'Additional information required':['Under review','Withdrawn'],
      Referred:['Applied','Closed'],Applied:['Interview','Offer','Closed'],Interview:['Offer','Closed'],Offer:['Closed']};
    if(!transitions[row.status]?.includes(nextStatus))return res.status(409).json({message:'That transition is unavailable.'});
    const note=String(req.body.note||req.body.alumniNote||'').trim().slice(0,500);
    if((nextStatus==='Additional information required'||(!reviewer&&nextStatus==='Under review'))&&!note)return res.status(400).json({message:'Include the requested information or question.'});
    row.status=nextStatus;
    if(reviewer && note)row.alumniNote=note;
    row.history.push({status:nextStatus,actor:req.user.id,note});
    if(['Closed','Withdrawn','Declined'].includes(nextStatus))row.activeKey=undefined;
    await row.save();
    res.json(await row.populate(people));
  } catch (error) { next(error); }
});

router.get('/:id/resume',async(req,res,next)=>{
  try{
    const row=await ReferralRequest.findOne({_id:req.params.id,$or:[{student:req.user.id},{alumnus:req.user.id,status:{$nin:['Withdrawn','Closed','Declined']}}]}).select('+attachment');
    if(!row?.attachment)return res.status(404).json({message:'Attachment unavailable.'});
    res.attachment('referral-resume.pdf').type('application/pdf').send(row.attachment);
  }catch(error){next(error);}
});
export default router;
