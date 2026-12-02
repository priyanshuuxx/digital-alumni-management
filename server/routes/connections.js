import { Router } from 'express';
import User from '../models/User.js';
import mongoose from 'mongoose';
import Connection from '../models/Connection.js';
const router=Router();
router.get('/',async(req,res,next)=>{
  try {res.json(await Connection.find({$or:[{from:req.user.id},{to:req.user.id}]}).populate('from to','name role').sort({updatedAt:-1}));} catch(e){next(e);}
});
router.post('/',async(req,res,next)=>{
  try {
    const id=req.body.userId;
    if(!mongoose.isObjectIdOrHexString(id)||id===req.user.id)return res.status(400).json({message:'Choose another member.'});
    const member = await User.findOne({_id:id,role:'alumni',verificationStatus:{$nin:['pending','rejected']}}).select('blockedMembers');
    if(!member)return res.status(404).json({message:'Member unavailable.'});
    if(member.blockedMembers.some((memberId) => String(memberId) === req.user.id) || req.user.blockedMembers?.some((memberId) => String(memberId) === String(id))) return res.status(403).json({message:'This member is unavailable for connections.'});
    res.status(201).json(await Connection.create({key:[id,req.user.id].sort().join(':'),from:req.user.id,to:id}));
  }catch(e){if(e.code===11000)return res.status(409).json({message:'A request or connection already exists.'});next(e);}
});
router.post('/block/:userId', async (req,res,next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.userId) || req.params.userId === req.user.id) return res.status(400).json({message:'Choose another member.'});
    if (!await User.exists({_id:req.params.userId})) return res.status(404).json({message:'Member unavailable.'});
    await User.updateOne({_id:req.user.id}, {$addToSet:{blockedMembers:req.params.userId}});
    await Connection.deleteMany({$or:[{from:req.user.id,to:req.params.userId},{from:req.params.userId,to:req.user.id}]});
    res.json({message:'Member blocked and any connection removed.'});
  } catch (error) { next(error); }
});
router.delete('/block/:userId', async (req,res,next) => {
  try {
    await User.updateOne({_id:req.user.id}, {$pull:{blockedMembers:req.params.userId}});
    res.json({message:'Member unblocked.'});
  } catch (error) { next(error); }
});
router.patch('/:id',async(req,res,next)=>{
  try {
    const row=await Connection.findOneAndUpdate({_id:req.params.id,to:req.user.id,status:'pending'},{$set:{status:'accepted'}},{new:true});
    if(!row)return res.status(404).json({message:'Incoming request unavailable.'});
    res.json(row);
  }catch(e){next(e);}
});
router.delete('/:id',async(req,res,next)=>{
  try{
    const row=await Connection.findOneAndDelete({_id:req.params.id,$or:[{from:req.user.id},{to:req.user.id}]});
    if(!row)return res.status(404).json({message:'Connection unavailable.'});
    res.json({message:'Removed.'});
  }catch(e){next(e);}
});
export default router;
