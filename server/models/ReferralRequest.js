import mongoose from 'mongoose';

const referralSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  alumnus: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  company: { type: String, trim: true, required: true, maxlength: 120 },
  jobTitle: { type: String, trim: true, required: true, maxlength: 140 },
  jobUrl: { type: String, trim: true, maxlength: 500, default: '' },
  message: { type: String, trim: true, required: true, maxlength: 800 },
  status: { type: String, enum: ['Requested', 'Accepted', 'Declined', 'Referred', 'Applied', 'Interview', 'Offer', 'Closed'], default: 'Requested' },
  alumniNote: { type: String, trim: true, maxlength: 500, default: '' },
}, { timestamps: true });

referralSchema.index({ student: 1, alumnus: 1, company: 1, jobTitle: 1, status: 1 });

export default mongoose.model('ReferralRequest', referralSchema);
