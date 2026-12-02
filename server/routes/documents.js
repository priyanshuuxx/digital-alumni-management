import express from 'express';
import mongoose from 'mongoose';
import Referral from '../models/ReferralRequest.js';
import File from '../models/PrivateDocument.js';
const router=express.Router();
router.put('/:kind',express.raw({type:'application/pdf',limit:'2mb'}),async(req,res,next)=>{
  try {
    const kind=req.params.kind;
    if(!['student','alumni'].includes(req.user.role)||!['resume','verification'].includes(kind))return res.sendStatus(403);
    if(!Buffer.isBuffer(req.body)||req.body.subarray(0,5).toString()!=='%PDF-'||!req.body.subarray(-1024).includes(Buffer.from('%%EOF')))return res.status(400).json({message:'Upload a valid PDF document.'});
    await File.updateOne({owner:req.user.id,kind},{$set:{bytes:req.body}},{upsert:true,runValidators:true});
    res.json({message:'Private document saved.'});
  }catch(e){next(e);}
});
router.get('/:owner/:kind',async(req,res,next)=>{
  try {
    const {owner,kind}=req.params;
    if(!mongoose.isObjectIdOrHexString(owner)||!['resume','verification'].includes(kind))return res.sendStatus(404);
    const own=owner===req.user.id;
    const allowed=kind==='verification'?req.user.role==='admin':own || (req.user.role==='alumni' && await Referral.exists({student:owner,alumnus:req.user.id,status:{$nin:['Closed','Declined','Withdrawn']}}));
    if(!allowed)return res.status(403).json({message:'Document access denied.'});
    const file=await File.findOne({owner,kind});
    if(!file)return res.status(404).json({message:'No document has been uploaded.'});
    res.attachment(kind+'.pdf').type('application/pdf').send(file.bytes);
  }catch(e){next(e);}
});
export default router;
