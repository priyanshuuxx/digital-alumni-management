import mongoose from 'mongoose';

const accountToken = new mongoose.Schema({
  digest: { type: String, required: true },
  expiresAt: { type: Date, required: true },
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  sessionVersion: { type: Number, default: 0 },
  passwordReset: { type: accountToken, select: false },
  emailVerification: { type: accountToken, select: false },
  emailVerifiedAt: { type: Date, default: null },
  lastSeen: { type: Date, default: null },
  role: { type: String, enum: ['admin', 'alumni', 'student'], default: 'student' },
  graduationYear: { type: Number, min: 1950, max: 2100 },
  institution: { type: String, trim: true, maxlength: 160, default: '' },
  program: { type: String, maxlength: 80, default: '' },
  enrollmentNumber: { type: String, trim: true, maxlength: 80, default: '' },
  verificationStatus: { type: String, enum: ['pending', 'verified', 'rejected', 'not_required'], default: 'not_required' },
  suspended: {type:Boolean,default:false},
  verificationHistory: [{decision:String,note:String,reviewer:{type:mongoose.Schema.Types.ObjectId,ref:'User'},at:{type:Date,default:Date.now}}],
  verificationNote: { type: String, trim: true, maxlength: 300, default: '' },
  verifiedAt: { type: Date, default: null },
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  department: { type: String, trim: true, maxlength: 80, default: '' },
  company: { type: String, trim: true, maxlength: 120, default: '' },
  jobTitle: { type: String, trim: true, maxlength: 120, default: '' },
  employmentSector: { type: String, trim: true, maxlength: 80, default: '' },
  location: { type: String, trim: true, maxlength: 120, default: '' },
  bio: { type: String, trim: true, maxlength: 500, default: '' },
  skills: [{ type: String, trim: true, maxlength: 40 }],
  desiredSkills: [{type:String, maxlength:60}],
  mentorshipTopics: [{type:String, maxlength:60}],
  targetRole: {type:String, maxlength:120, default:''},
  careerInterests: [{ type: String, trim: true, maxlength: 60 }],
  careerJourney: [{
    year: { type: Number, min: 1950, max: 2100, required: true },
    title: { type: String, trim: true, required: true, maxlength: 120 },
    company: { type: String, trim: true, maxlength: 120, default: '' },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    skills: [{ type: String, trim: true, maxlength: 40 }],
  }],
  mentorSlots: [Date],
  offerReferrals: {type:Boolean,default:false},
  showDirectoryEmail: {type:Boolean,default:false},
  receiveNotifications: {type:Boolean,default:true},
  savedJobs: [{type:mongoose.Schema.Types.ObjectId,ref:'Opportunity'}],
  blockedMembers: [{type:mongoose.Schema.Types.ObjectId,ref:'User'}],
  readUpdates: [String],
  hasPhoto: {type:Boolean,default:false},
  openToMentoring: { type: Boolean, default: false },
  openToWork: { type: Boolean, default: false },
  savedAlumni: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Alumni' }],
}, { timestamps: true });

userSchema.index({ 'passwordReset.digest': 1 }, { sparse: true });
userSchema.index({ 'emailVerification.digest': 1 }, { sparse: true });
userSchema.index({ role: 1, verificationStatus: 1 });

export default mongoose.model('User', userSchema);
