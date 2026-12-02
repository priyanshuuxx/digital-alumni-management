import mongoose from 'mongoose';

const referralSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  alumnus: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  company: { type: String, trim: true, required: true, maxlength: 120 },
  jobTitle: { type: String, trim: true, required: true, maxlength: 140 },
  jobUrl: { type: String, trim: true, maxlength: 500, default: '' },
  message: { type: String, trim: true, required: true, maxlength: 800 },
  status: { type: String, enum: ['Requested', 'Under review', 'Additional information required', 'Accepted', 'Declined', 'Referred', 'Applied', 'Interview', 'Offer', 'Closed', 'Withdrawn'], default: 'Requested' },
  opportunity: {type:mongoose.Schema.Types.ObjectId,ref:'Opportunity'},
  activeKey:String,
  attachment:{type:Buffer,select:false},
  hasAttachment:{type:Boolean, default:false},
  history:[{status:String,note:{type:String,maxlength:500},actor:{type:mongoose.Schema.Types.ObjectId,ref:'User'},at:{type:Date,default:Date.now}}],
  alumniNote: { type: String, trim: true, maxlength: 500, default: '' },
}, { timestamps: true, optimisticConcurrency:true });

referralSchema.index({ student: 1, alumnus: 1, company: 1, jobTitle: 1, status: 1 });

referralSchema.index({activeKey:1},{unique:true,sparse:true});
export default mongoose.model('ReferralRequest', referralSchema);
