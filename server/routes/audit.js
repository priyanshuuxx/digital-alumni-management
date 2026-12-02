import { Router } from 'express';
import mongoose from 'mongoose';
const Audit = mongoose.model('Audit', new mongoose.Schema({
  actor:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
  method:String, action:String, resource:{type:String,index:true}, resourceId:String, summary:{type:String,maxlength:240},
},{timestamps:true}));
export function auditWrites(req,res,next) {
  if (['POST','PUT','PATCH','DELETE'].includes(req.method) && !req.path.endsWith('/preview')) {
    const parts=req.path.split('/').filter(Boolean);
    res.once('finish', () => {
      if (req.user?.role !== 'admin' || res.statusCode >= 400) return;
      const resource=parts.find(v=>['institution','users','alumni','events','opportunities'].includes(v));
      if (!resource) return;
      Audit.create({actor:req.user.id,method:req.method,action:`${req.method.toLowerCase()}_${resource}`,resource,resourceId:parts.find(v=>/^[a-f0-9]{24}$/i.test(v)) || '',summary:`Administrator ${req.method.toLowerCase()} ${resource.replace(/s$/, '')} record`})
        .catch(()=>console.error('Administrative audit write failed.'));
    });
  }
  next();
}
const router=Router();
router.get('/',async(req,res,next)=>{
  try{
    const page=Number(req.query.page || 1);
    if(!Number.isSafeInteger(page)||page<1||page>100000)return res.status(400).json({message:'Invalid page.'});
    const where=req.query.resource?{resource:String(req.query.resource)}:{};
    const [rows,total]=await Promise.all([Audit.find(where).sort({_id:-1}).skip((page-1)*25).limit(25).populate('actor','name'),Audit.countDocuments(where)]);
    res.json({rows,total,page});
  }catch(e){next(e);}
});
export default router;
