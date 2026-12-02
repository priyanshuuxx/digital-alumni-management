import mongoose from 'mongoose';

const alumniSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
  enrollmentNumber: { type: String, trim: true, maxlength: 80, default: '' },
  role: { type: String, default: 'Alumni' },
  company: { type: String, default: '' },
  graduationYear: { type: Number },
  cohort: { type: String, default: '' },
  institution: { type: String, default: '' },
  sourceKey: { type: String },
  sourceUrl: { type: String, default: '' },
  sourceName: { type: String, default: '' },
  sourcePublishedYear: { type: Number },
  sourceVerifiedAt: { type: Date },
  department: { type: String, default: 'Computer Science' },
  location: { type: String, default: '' },
  bio: { type: String, default: '', maxlength: 500 },
  skills: [{ type: String, trim: true, maxlength: 40 }],
  openToMentoring: { type: Boolean, default: false },
  openToWork: { type: Boolean, default: false },
  recordOrigin: { type: String, enum: ['manual', 'import', 'sample', 'public'], default: 'manual' },
  avatar: { type: String, default: '' },
  status: { type: String, enum: ['Connected', 'Invited', 'Pending', 'Public profile'], default: 'Connected' },
  createdAt: { type: Date, default: Date.now },
}, { timestamps: true });

alumniSchema.index({ sourceKey: 1 }, { unique: true, sparse: true });
alumniSchema.index({ department: 1, graduationYear: -1 });
alumniSchema.index({ enrollmentNumber: 1 }, { sparse: true });

export default mongoose.model('Alumni', alumniSchema);
