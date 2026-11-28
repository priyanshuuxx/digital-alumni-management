import mongoose from 'mongoose';

const mentorshipSchema = new mongoose.Schema({
  requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  mentor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  topic: { type: String, trim: true, required: true, maxlength: 120 },
  message: { type: String, trim: true, required: true, maxlength: 800 },
  status: { type: String, enum: ['Pending', 'Accepted', 'Declined', 'Scheduled'], default: 'Pending' },
  scheduledAt: { type: Date, default: null },
  meetingLink: { type: String, trim: true, maxlength: 500, default: '' },
}, { timestamps: true });

export default mongoose.model('MentorshipRequest', mentorshipSchema);
