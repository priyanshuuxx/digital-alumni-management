import { Router } from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Alumni from '../models/Alumni.js';
import { requireAdmin } from '../middleware/auth.js';
import { passwordHint, validPassword } from '../validators/credentials.js';

const router = Router();

router.post('/admins', requireAdmin, async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) return res.status(400).json({ message: 'Enter a name between 2 and 80 characters.' });
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.length > 254) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (!validPassword(password)) return res.status(400).json({ message: passwordHint });
    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) return res.status(409).json({ message: 'An account with this email already exists.' });
    const user = await User.create({ name: name.trim(), email: normalizedEmail, passwordHash: await bcrypt.hash(password, 12), role: 'admin', verificationStatus: 'not_required' });
    res.status(201).json({ user: { id: user.id, name: user.name, email: user.email, role: user.role }, message: 'Administrator account created.' });
  } catch (error) { next(error); }
});

router.get('/pending-alumni', requireAdmin, async (_req, res, next) => {
  try {
    const users = await User.find({ role: { $in: ['student', 'alumni'] }, verificationStatus: 'pending' })
      .select('role program name email institution enrollmentNumber graduationYear department company jobTitle createdAt')
      .sort({ createdAt: 1 }).limit(200).lean();
    res.json(users);
  } catch (error) { next(error); }
});

router.patch('/:id/verification', requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid alumni account.' });
    const { decision, note = '' } = req.body;
    if (!['verified', 'rejected'].includes(decision)) return res.status(400).json({ message: 'Choose approve or reject.' });
    if(typeof note!=='string'||note.length>300||(decision==='rejected'&&!note.trim()))return res.status(400).json({message:'Include a reason for rejection (up to 300 characters).'});
    const user=await User.findOneAndUpdate({_id:req.params.id,role:{$in:['alumni','student']},verificationStatus:'pending'},{$set:{verificationStatus:decision,verificationNote:note.trim(),verifiedBy:req.user.id,verifiedAt:decision==='verified'?new Date():null},$push:{verificationHistory:{decision,note:note.trim(),reviewer:req.user.id}}},{new:true});
    if(!user)return res.status(409).json({message:'This account is no longer awaiting review.'});
    if (user.role === 'alumni') await Alumni.findOneAndUpdate({ email: user.email }, {
      $set: {
        name: user.name, role: user.jobTitle || 'Alumni', company: user.company,
        graduationYear: user.graduationYear, institution: user.institution, enrollmentNumber: user.enrollmentNumber,
        department: user.department || 'Other', location: user.location,
        status: decision === 'verified' ? 'Connected' : 'Pending',
      },
      $setOnInsert: { email: user.email, recordOrigin: 'manual' },
    }, { upsert: true, new: true, runValidators: true });
    res.json({ id: user.id, verificationStatus: user.verificationStatus, verificationNote: user.verificationNote });
  } catch (error) { next(error); }
});

router.get('/accounts',requireAdmin,async(req,res,next)=>{
  try{
    const page=Number(req.query.page||1);
    if(!Number.isSafeInteger(page)||page<1||page>100000)return res.status(400).json({message:'Invalid page.'});
    const [rows,total]=await Promise.all([User.find({role:{$ne:'admin'}}).select('name email role suspended verificationStatus verificationHistory').sort({_id:-1}).skip((page-1)*25).limit(25),User.countDocuments({role:{$ne:'admin'}})]);
    res.json({rows,total});
  }catch(error){next(error);}
});
router.patch('/:id/suspension',requireAdmin,async(req,res,next)=>{
  try{
    const suspended=req.body.suspended;
    if(typeof suspended!=='boolean')return res.status(400).json({message:'Specify suspension status.'});
    const user=await User.findOneAndUpdate({_id:req.params.id,role:{$ne:'admin'}},{$set:{suspended},$inc:{sessionVersion:1}},{new:true});
    if(!user)return res.status(404).json({message:'Member unavailable.'});
    res.json({suspended:user.suspended});
  }catch(error){next(error);}
});
export default router;
