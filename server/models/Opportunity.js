import mongoose from 'mongoose';

const applicationSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  message: { type: String, trim: true, maxlength: 800, default: '' },
  status: { type: String, enum: ['Submitted', 'In review', 'Contacted', 'Accepted', 'Declined'], default: 'Submitted' },
  createdAt: { type: Date, default: Date.now },
}, { _id: true });

const opportunitySchema = new mongoose.Schema({
  type: { type: String, enum: ['job', 'office_visit'], required: true },
  title: { type: String, required: true, trim: true, maxlength: 140 },
  company: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, trim: true, maxlength: 1800 },
  location: { type: String, trim: true, maxlength: 160, default: '' },
  workMode: { type: String, enum: ['On-site', 'Hybrid', 'Remote'], default: 'On-site' },
  employmentType: { type: String, enum: ['Full-time', 'Internship', 'Part-time', 'Graduate program', 'Visit'], default: 'Full-time' },
  date: { type: Date },
  capacity: { type: Number, min: 1, max: 200, default: 20 },
  link: { type: String, trim: true, maxlength: 500, default: '' },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: function authorRequired() { return !this.sourceUrl; } },
  sourceUrl: { type: String, trim: true, maxlength: 500, default: '' },
  sourceName: { type: String, trim: true, maxlength: 120, default: '' },
  sourceCheckedAt: { type: Date },
  recordOrigin: { type: String, enum: ['community', 'curated'], default: 'community' },
  applications: [applicationSchema],
  expiresAt: { type: Date, required: true },
}, { timestamps: true });

opportunitySchema.index({ expiresAt: 1, createdAt: -1 });
export default mongoose.model('Opportunity', opportunitySchema);
